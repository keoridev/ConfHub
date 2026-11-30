package handler

import (
	"crypto/rand"
	"encoding/hex"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	mw "confapp/internal/middleware"
	"confapp/internal/models"
)

const maxDonationLogoSize = 2 * 1024 * 1024 // 2 MB

// Simple per-IP sliding window limiter to prevent public donation/upload spam.
var donationLimiter = struct {
	mu       sync.Mutex
	requests map[string][]time.Time
}{
	requests: make(map[string][]time.Time),
}

func allowDonationFromIP(ip string) bool {
	const maxRequests = 10
	const window = 10 * time.Minute
	now := time.Now()
	cutoff := now.Add(-window)

	donationLimiter.mu.Lock()
	defer donationLimiter.mu.Unlock()

	history := donationLimiter.requests[ip]
	kept := history[:0]
	for _, ts := range history {
		if ts.After(cutoff) {
			kept = append(kept, ts)
		}
	}
	if len(kept) >= maxRequests {
		donationLimiter.requests[ip] = kept
		return false
	}
	donationLimiter.requests[ip] = append(kept, now)
	return true
}

// ── Public Donation Routes ───────────────────

func (h *Handler) GetDonationSummary(c *gin.Context) {
	confID := int64(1)
	if q := c.Query("conferenceId"); q != "" {
		if parsed, err := strconv.ParseInt(q, 10, 64); err == nil && parsed > 0 {
			confID = parsed
		}
	} else {
		if cur, err := h.db.GetCurrentConference(c.Request.Context()); err == nil && cur != nil {
			confID = cur.ID
		}
	}

	summary, err := h.db.GetDonationSummary(c.Request.Context(), confID)
	if err != nil {
		h.logger.Error("get donation summary failed", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "DB_ERROR", "не удалось загрузить данные о донатах")
		return
	}
	mw.WriteJSON(c, http.StatusOK, summary)
}

func (h *Handler) CreateDonation(c *gin.Context) {
	if !allowDonationFromIP(c.ClientIP()) {
		mw.WriteError(c, http.StatusTooManyRequests, "RATE_LIMITED", "слишком много заявок с одного IP, попробуйте через 10 минут")
		return
	}

	var (
		sectionID        int64
		donorName        string
		donorRole        string
		donorOrg         string
		donorContact     string
		amount           int
		paymentMethod    string
		paymentReference string
		message          string
		isAnonymous      bool
		logoStored       *string
	)

	ct := c.GetHeader("Content-Type")
	if strings.HasPrefix(ct, "multipart/form-data") {
		if err := c.Request.ParseMultipartForm(4 << 20); err != nil {
			mw.WriteError(c, http.StatusBadRequest, "INVALID_FORM", "неверный формат формы")
			return
		}
		sectionID, _ = strconv.ParseInt(c.PostForm("sectionId"), 10, 64)
		amount, _ = strconv.Atoi(c.PostForm("amount"))
		donorName = c.PostForm("donorName")
		donorRole = c.PostForm("donorRole")
		donorOrg = c.PostForm("donorOrg")
		donorContact = c.PostForm("donorContact")
		paymentMethod = c.PostForm("paymentMethod")
		paymentReference = c.PostForm("paymentReference")
		message = c.PostForm("message")
		isAnonymous = c.PostForm("isAnonymous") == "true" || c.PostForm("isAnonymous") == "1"

		// Optional logo file upload
		if fileHeader, err := c.FormFile("logo"); err == nil && fileHeader != nil && !isAnonymous {
			if fileHeader.Size > maxDonationLogoSize {
				mw.WriteError(c, http.StatusRequestEntityTooLarge, "LOGO_TOO_LARGE", "логотип слишком большой (макс. 2 МБ)")
				return
			}
			f, err := fileHeader.Open()
			if err != nil {
				mw.WriteError(c, http.StatusBadRequest, "LOGO_READ_ERROR", "не удалось прочитать файл логотипа")
				return
			}
			defer f.Close()

			data, err := io.ReadAll(io.LimitReader(f, maxDonationLogoSize+1))
			if err != nil {
				mw.WriteError(c, http.StatusBadRequest, "LOGO_READ_ERROR", "ошибка чтения файла логотипа")
				return
			}
			if len(data) > maxDonationLogoSize {
				mw.WriteError(c, http.StatusRequestEntityTooLarge, "LOGO_TOO_LARGE", "логотип слишком большой (макс. 2 МБ)")
				return
			}

			detected := http.DetectContentType(data)
			var ext string
			switch detected {
			case "image/png":
				ext = ".png"
			case "image/jpeg":
				ext = ".jpg"
			case "image/webp":
				ext = ".webp"
			default:
				mw.WriteError(c, http.StatusUnsupportedMediaType, "UNSUPPORTED_LOGO", "поддерживаются только изображения PNG, JPG или WEBP")
				return
			}

			logoDir := filepath.Join(h.cfg.UploadDir, "donation-logos")
			if err := os.MkdirAll(logoDir, 0755); err != nil {
				h.logger.Error("mkdir donation-logos failed", "error", err)
				mw.WriteError(c, http.StatusInternalServerError, "INTERNAL", "не удалось сохранить логотип")
				return
			}

			randBytes := make([]byte, 16)
			if _, err := rand.Read(randBytes); err != nil {
				mw.WriteError(c, http.StatusInternalServerError, "INTERNAL", "ошибка генерации имени файла")
				return
			}
			relName := filepath.Join("donation-logos", hex.EncodeToString(randBytes)+ext)
			fullPath := filepath.Join(h.cfg.UploadDir, relName)
			if err := os.WriteFile(fullPath, data, 0644); err != nil {
				h.logger.Error("write donation logo failed", "error", err)
				mw.WriteError(c, http.StatusInternalServerError, "INTERNAL", "не удалось сохранить логотип")
				return
			}
			stored := filepath.ToSlash(relName)
			logoStored = &stored
		}
	} else {
		var req struct {
			SectionID        int64  `json:"sectionId"`
			DonorName        string `json:"donorName"`
			DonorRole        string `json:"donorRole"`
			DonorOrg         string `json:"donorOrg"`
			DonorContact     string `json:"donorContact"`
			Amount           int    `json:"amount"`
			PaymentMethod    string `json:"paymentMethod"`
			PaymentReference string `json:"paymentReference"`
			Message          string `json:"message"`
			IsAnonymous      bool   `json:"isAnonymous"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			mw.WriteError(c, http.StatusBadRequest, "INVALID_JSON", "неверный формат запроса")
			return
		}
		sectionID = req.SectionID
		donorName = req.DonorName
		donorRole = req.DonorRole
		donorOrg = req.DonorOrg
		donorContact = req.DonorContact
		amount = req.Amount
		paymentMethod = req.PaymentMethod
		paymentReference = req.PaymentReference
		message = req.Message
		isAnonymous = req.IsAnonymous
	}

	cleanupLogo := func() {
		if logoStored != nil && *logoStored != "" {
			_ = os.Remove(filepath.Join(h.cfg.UploadDir, filepath.FromSlash(*logoStored)))
		}
	}

	if sectionID <= 0 {
		cleanupLogo()
		mw.WriteError(c, http.StatusBadRequest, "INVALID_SECTION", "выберите секцию")
		return
	}
	exists, err := h.db.SectionExists(c.Request.Context(), sectionID)
	if err != nil {
		cleanupLogo()
		mw.WriteError(c, http.StatusInternalServerError, "DB_ERROR", "ошибка проверки секции")
		return
	}
	if !exists {
		cleanupLogo()
		mw.WriteError(c, http.StatusNotFound, "SECTION_NOT_FOUND", "секция не найдена")
		return
	}

	if amount < 50 || amount > 10000000 {
		cleanupLogo()
		mw.WriteError(c, http.StatusBadRequest, "INVALID_AMOUNT", "сумма должна быть от 50 до 10 000 000 сом")
		return
	}

	donorName = strings.TrimSpace(donorName)
	if donorName == "" {
		if isAnonymous {
			donorName = "Анонимный спонсор"
		} else {
			cleanupLogo()
			mw.WriteError(c, http.StatusBadRequest, "INVALID_NAME", "укажите ваше имя или отметьте «Анонимно»")
			return
		}
	}
	if utf8.RuneCountInString(donorName) > 200 {
		cleanupLogo()
		mw.WriteError(c, http.StatusBadRequest, "INVALID_NAME", "имя не должно превышать 200 символов")
		return
	}

	method := strings.TrimSpace(strings.ToLower(paymentMethod))
	switch method {
	case "elqr", "mbank", "odengi", "card", "cash":
	case "":
		method = "elqr"
	default:
		cleanupLogo()
		mw.WriteError(c, http.StatusBadRequest, "INVALID_METHOD", "неизвестный способ оплаты")
		return
	}

	trimOpt := func(s string, max int) (*string, bool) {
		v := strings.TrimSpace(s)
		if v == "" {
			return nil, true
		}
		if utf8.RuneCountInString(v) > max {
			return nil, false
		}
		return &v, true
	}

	donorRolePtr, ok := trimOpt(donorRole, 160)
	if !ok {
		cleanupLogo()
		mw.WriteError(c, http.StatusBadRequest, "INVALID_ROLE", "поле «Кто вы» не должно превышать 160 символов")
		return
	}
	donorOrgPtr, ok := trimOpt(donorOrg, 200)
	if !ok {
		cleanupLogo()
		mw.WriteError(c, http.StatusBadRequest, "INVALID_ORG", "организация не должна превышать 200 символов")
		return
	}
	donorContactPtr, ok := trimOpt(donorContact, 200)
	if !ok {
		cleanupLogo()
		mw.WriteError(c, http.StatusBadRequest, "INVALID_CONTACT", "контакт не должен превышать 200 символов")
		return
	}
	paymentRefPtr, ok := trimOpt(paymentReference, 120)
	if !ok {
		cleanupLogo()
		mw.WriteError(c, http.StatusBadRequest, "INVALID_REF", "номер чека не должен превышать 120 символов")
		return
	}
	messagePtr, ok := trimOpt(message, 500)
	if !ok {
		cleanupLogo()
		mw.WriteError(c, http.StatusBadRequest, "INVALID_MESSAGE", "сообщение не должно превышать 500 символов")
		return
	}

	donation := &models.Donation{
		SectionID:        sectionID,
		DonorName:        donorName,
		DonorRole:        donorRolePtr,
		DonorOrg:         donorOrgPtr,
		DonorLogoStored:  logoStored,
		DonorContact:     donorContactPtr,
		Amount:           amount,
		Currency:         "KGS",
		PaymentMethod:    method,
		PaymentReference: paymentRefPtr,
		Message:          messagePtr,
		IsAnonymous:      isAnonymous,
		Status:           "pending",
	}

	if err := h.db.CreateDonation(c.Request.Context(), donation); err != nil {
		cleanupLogo()
		h.logger.Error("create donation failed", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "DB_ERROR", "не удалось сохранить заявку на донат")
		return
	}

	mw.WriteJSON(c, http.StatusCreated, donation)
}

// GetDonationLogo serves an uploaded sponsor logo safely.
// Public callers can view logos only for confirmed, non-anonymous donations;
// admins can preview any donation's logo.
func (h *Handler) GetDonationLogo(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_ID", "неверный ID")
		return
	}

	stored, status, isAnonymous, found, err := h.db.GetDonationLogo(c.Request.Context(), id)
	if err != nil {
		mw.WriteError(c, http.StatusInternalServerError, "DB_ERROR", "ошибка загрузки логотипа")
		return
	}
	if !found || stored == "" {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "логотип не найден")
		return
	}

	user := mw.GetUser(c)
	isAdmin := user != nil && user.Role == "admin"
	if !isAdmin && (status != "confirmed" || isAnonymous) {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "логотип недоступен")
		return
	}

	// Prevent path traversal
	cleanRel := filepath.Clean(filepath.FromSlash(stored))
	if strings.Contains(cleanRel, "..") || !strings.HasPrefix(cleanRel, "donation-logos") {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "логотип не найден")
		return
	}

	fullPath := filepath.Join(h.cfg.UploadDir, cleanRel)
	data, err := os.ReadFile(fullPath)
	if err != nil {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "файл логотипа не найден")
		return
	}

	contentType := http.DetectContentType(data)
	if contentType != "image/png" && contentType != "image/jpeg" && contentType != "image/webp" {
		mw.WriteError(c, http.StatusUnsupportedMediaType, "UNSUPPORTED_LOGO", "некорректный формат файла")
		return
	}

	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("Cache-Control", "public, max-age=86400")
	c.Data(http.StatusOK, contentType, data)
}

// ── Admin Donation Routes ────────────────────

func (h *Handler) AdminListDonations(c *gin.Context) {
	confID := int64(1)
	if cur, err := h.db.GetCurrentConference(c.Request.Context()); err == nil && cur != nil {
		confID = cur.ID
	}

	statusFilter := strings.TrimSpace(c.Query("status"))
	if statusFilter != "" && statusFilter != "pending" && statusFilter != "confirmed" && statusFilter != "rejected" {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_STATUS", "допустимые статусы: pending, confirmed, rejected")
		return
	}

	var sectionID int64
	if q := c.Query("sectionId"); q != "" {
		if parsed, err := strconv.ParseInt(q, 10, 64); err == nil && parsed > 0 {
			sectionID = parsed
		}
	}

	list, err := h.db.ListAdminDonations(c.Request.Context(), confID, statusFilter, sectionID)
	if err != nil {
		h.logger.Error("admin list donations failed", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "DB_ERROR", "не удалось получить список донатов")
		return
	}
	mw.WriteJSON(c, http.StatusOK, list)
}

func (h *Handler) AdminUpdateDonationStatus(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_ID", "неверный ID доната")
		return
	}

	var req struct {
		Status string `json:"status"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_JSON", "неверный формат запроса")
		return
	}

	if req.Status != "pending" && req.Status != "confirmed" && req.Status != "rejected" {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_STATUS", "допустимые статусы: pending, confirmed, rejected")
		return
	}

	updated, err := h.db.UpdateDonationStatus(c.Request.Context(), id, req.Status)
	if err != nil {
		h.logger.Error("update donation status failed", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "DB_ERROR", "не удалось обновить статус")
		return
	}
	if !updated {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "донат не найден")
		return
	}

	mw.WriteJSON(c, http.StatusOK, gin.H{"id": id, "status": req.Status})
}

func (h *Handler) AdminDeleteDonation(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_ID", "неверный ID доната")
		return
	}

	storedLogo, deleted, err := h.db.DeleteDonation(c.Request.Context(), id)
	if err != nil {
		h.logger.Error("delete donation failed", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "DB_ERROR", "не удалось удалить донат")
		return
	}
	if !deleted {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "донат не найден")
		return
	}
	if storedLogo != "" {
		_ = os.Remove(filepath.Join(h.cfg.UploadDir, filepath.FromSlash(storedLogo)))
	}

	mw.WriteJSON(c, http.StatusOK, gin.H{"deleted": true})
}

func (h *Handler) AdminUpdateDonationSettings(c *gin.Context) {
	confID := int64(1)
	if cur, err := h.db.GetCurrentConference(c.Request.Context()); err == nil && cur != nil {
		confID = cur.ID
	}

	var req models.DonationSettings
	if err := c.ShouldBindJSON(&req); err != nil {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_JSON", "неверный формат настроек")
		return
	}
	if err := req.Normalize(); err != nil {
		mw.WriteError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	updated, err := h.db.UpdateConferenceDonationSettings(c.Request.Context(), confID, &req)
	if err != nil {
		h.logger.Error("update donation settings failed", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "DB_ERROR", "не удалось сохранить настройки донатов")
		return
	}
	if !updated {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "конференция не найдена")
		return
	}

	mw.WriteJSON(c, http.StatusOK, req)
}

func (h *Handler) AdminUpdateSectionDonationGoal(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_ID", "неверный ID секции")
		return
	}

	var req struct {
		GoalAmount int `json:"goalAmount"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_JSON", "неверный формат запроса")
		return
	}
	if req.GoalAmount < 0 || req.GoalAmount > 100000000 {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_GOAL", "цель должна быть от 0 до 100 000 000 сом")
		return
	}

	updated, err := h.db.UpdateSectionDonationGoal(c.Request.Context(), id, req.GoalAmount)
	if err != nil {
		h.logger.Error("update section donation goal failed", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "DB_ERROR", "не удалось обновить цель секции")
		return
	}
	if !updated {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "секция не найдена")
		return
	}

	mw.WriteJSON(c, http.StatusOK, gin.H{"sectionId": id, "goalAmount": req.GoalAmount})
}
