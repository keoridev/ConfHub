package handler

import (
	"crypto/rand"
	"encoding/hex"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	mw "confapp/internal/middleware"
	"confapp/internal/models"
)

const maxDonationLogoSize = 2 * 1024 * 1024 // 2 MB, sponsor logos and the payment QR

const donationQRDir = "donation-qr"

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

// saveDonationImage stores an optional PNG/JPG/WEBP form file under UploadDir/dir and returns
// its relative path ("" when the field is absent). On failure it writes the error response.
func (h *Handler) saveDonationImage(c *gin.Context, field, dir string) (string, bool) {
	fileHeader, err := c.FormFile(field)
	if err != nil || fileHeader == nil {
		return "", true
	}
	if fileHeader.Size > maxDonationLogoSize {
		mw.WriteError(c, http.StatusRequestEntityTooLarge, "IMAGE_TOO_LARGE", "изображение слишком большое (макс. 2 МБ)")
		return "", false
	}
	f, err := fileHeader.Open()
	if err != nil {
		mw.WriteError(c, http.StatusBadRequest, "IMAGE_READ_ERROR", "не удалось прочитать изображение")
		return "", false
	}
	defer f.Close()

	data, err := io.ReadAll(io.LimitReader(f, maxDonationLogoSize+1))
	if err != nil {
		mw.WriteError(c, http.StatusBadRequest, "IMAGE_READ_ERROR", "не удалось прочитать изображение")
		return "", false
	}
	if len(data) > maxDonationLogoSize {
		mw.WriteError(c, http.StatusRequestEntityTooLarge, "IMAGE_TOO_LARGE", "изображение слишком большое (макс. 2 МБ)")
		return "", false
	}

	var ext string
	switch http.DetectContentType(data) {
	case "image/png":
		ext = ".png"
	case "image/jpeg":
		ext = ".jpg"
	case "image/webp":
		ext = ".webp"
	default:
		mw.WriteError(c, http.StatusUnsupportedMediaType, "UNSUPPORTED_IMAGE", "поддерживаются только изображения PNG, JPG или WEBP")
		return "", false
	}

	if err := os.MkdirAll(filepath.Join(h.cfg.UploadDir, dir), 0755); err != nil {
		h.logger.Error("mkdir failed", "dir", dir, "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "INTERNAL", "не удалось сохранить изображение")
		return "", false
	}
	name, err := randomHex(16)
	if err != nil {
		mw.WriteError(c, http.StatusInternalServerError, "INTERNAL", "не удалось сохранить изображение")
		return "", false
	}
	rel := filepath.Join(dir, name+ext)
	if err := os.WriteFile(filepath.Join(h.cfg.UploadDir, rel), data, 0644); err != nil {
		h.logger.Error("write image failed", "dir", dir, "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "INTERNAL", "не удалось сохранить изображение")
		return "", false
	}
	return filepath.ToSlash(rel), true
}

func randomHex(n int) (string, error) {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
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
		if !isAnonymous {
			stored, ok := h.saveDonationImage(c, "logo", "donation-logos")
			if !ok {
				return
			}
			if stored != "" {
				logoStored = &stored
			}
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

	trackToken, err := randomHex(24)
	if err != nil {
		cleanupLogo()
		mw.WriteError(c, http.StatusInternalServerError, "INTERNAL", "не удалось сохранить заявку на донат")
		return
	}

	donation := &models.Donation{
		TrackToken:       trackToken,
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

// TrackDonation lets a donor see the state of their own contribution by its secret token.
func (h *Handler) TrackDonation(c *gin.Context) {
	d, err := h.db.GetTrackedDonation(c.Request.Context(), c.Param("token"))
	if err != nil {
		h.logger.Error("track donation failed", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "DB_ERROR", "не удалось загрузить взнос")
		return
	}
	if d == nil {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "взнос не найден")
		return
	}
	c.Header("Cache-Control", "no-store")
	mw.WriteJSON(c, http.StatusOK, d)
}

// ReportDonationPaid records that the donor has sent the money. It never confirms the donation:
// only an admin does that after checking the account.
func (h *Handler) ReportDonationPaid(c *gin.Context) {
	var req struct {
		PaymentMethod    string `json:"paymentMethod"`
		PaymentReference string `json:"paymentReference"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_JSON", "неверный формат запроса")
		return
	}
	switch req.PaymentMethod {
	case "elqr", "mbank", "odengi", "card", "cash":
	default:
		mw.WriteError(c, http.StatusBadRequest, "INVALID_METHOD", "неизвестный способ оплаты")
		return
	}
	ref := strings.TrimSpace(req.PaymentReference)
	if utf8.RuneCountInString(ref) > 120 {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_REF", "номер чека не должен превышать 120 символов")
		return
	}

	token := c.Param("token")
	updated, err := h.db.ReportDonationPaid(c.Request.Context(), token, req.PaymentMethod, ref)
	if err != nil {
		h.logger.Error("report donation paid failed", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "DB_ERROR", "не удалось сохранить отметку о переводе")
		return
	}
	if !updated {
		mw.WriteError(c, http.StatusConflict, "NOT_PENDING", "взнос не найден или уже проверен")
		return
	}
	h.TrackDonation(c)
}

var donationQRName = regexp.MustCompile(`^[0-9a-f]{32}\.(png|jpg|webp)$`)

// GetDonationQR serves the payment QR picture uploaded by an admin.
func (h *Handler) GetDonationQR(c *gin.Context) {
	name := c.Param("name")
	if !donationQRName.MatchString(name) {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "QR-код не найден")
		return
	}
	data, err := os.ReadFile(filepath.Join(h.cfg.UploadDir, donationQRDir, name))
	if err != nil {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "QR-код не найден")
		return
	}
	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("Cache-Control", "public, max-age=86400")
	c.Data(http.StatusOK, http.DetectContentType(data), data)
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

// AdminUploadDonationQR stores a QR picture and returns its URL. It is shown to donors only
// after the admin saves the settings with this URL.
func (h *Handler) AdminUploadDonationQR(c *gin.Context) {
	stored, ok := h.saveDonationImage(c, "qr", donationQRDir)
	if !ok {
		return
	}
	if stored == "" {
		mw.WriteError(c, http.StatusBadRequest, "NO_FILE", "выберите картинку с QR-кодом")
		return
	}
	mw.WriteJSON(c, http.StatusCreated, gin.H{"url": models.DonationQRPath + filepath.Base(stored)})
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
