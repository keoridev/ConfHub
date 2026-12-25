package handler

import (
	"bytes"
	"encoding/csv"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	mw "confapp/internal/middleware"
	"confapp/internal/models"
)

func (h *Handler) currentConferenceID(c *gin.Context) int64 {
	if cur, err := h.db.GetCurrentConference(c.Request.Context()); err == nil && cur != nil {
		return cur.ID
	}
	return 1
}

func actorOf(c *gin.Context) models.Actor {
	if u := mw.GetUser(c); u != nil {
		return models.Actor{ID: u.ID, Login: u.Login}
	}
	return models.Actor{}
}

// writeDonationError maps rule violations to clear answers and hides everything else.
func (h *Handler) writeDonationError(c *gin.Context, err error, fallback string) {
	switch {
	case errors.Is(err, models.ErrDonationNotFound), errors.Is(err, models.ErrSectionNotFound), errors.Is(err, models.ErrExpenseNotFound):
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", err.Error())
	case errors.Is(err, models.ErrDonationReasonRequired):
		mw.WriteError(c, http.StatusBadRequest, "REASON_REQUIRED", err.Error())
	case errors.Is(err, models.ErrDonationWasConfirmed), errors.Is(err, models.ErrExpenseOverBalance):
		mw.WriteError(c, http.StatusConflict, "CONFLICT", err.Error())
	default:
		h.logger.Error("donation operation failed", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "DB_ERROR", fallback)
	}
}

// ── Public ───────────────────────────────────

func (h *Handler) GetDonationReport(c *gin.Context) {
	report, err := h.db.GetDonationReport(c.Request.Context(), h.currentConferenceID(c), false)
	if err != nil {
		h.writeDonationError(c, err, "не удалось загрузить отчёт")
		return
	}
	mw.WriteJSON(c, http.StatusOK, report)
}

// ── Admin ────────────────────────────────────

func (h *Handler) AdminGetDonationSettings(c *gin.Context) {
	s, err := h.db.GetDonationSettings(c.Request.Context(), h.currentConferenceID(c))
	if err != nil {
		h.writeDonationError(c, err, "не удалось загрузить настройки донатов")
		return
	}
	s.TermsVersion = s.CurrentTermsVersion()
	mw.WriteJSON(c, http.StatusOK, gin.H{"settings": s, "missing": s.MissingForLaunch()})
}

func (h *Handler) AdminUpdateDonationStatus(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_ID", "неверный ID доната")
		return
	}
	var req struct {
		Status string `json:"status"`
		Reason string `json:"reason"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_JSON", "неверный формат запроса")
		return
	}
	if req.Status != "pending" && req.Status != "confirmed" && req.Status != "rejected" {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_STATUS", "допустимые статусы: pending, confirmed, rejected")
		return
	}
	reason := strings.TrimSpace(req.Reason)
	if utf8.RuneCountInString(reason) > 500 {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_REASON", "причина длиннее 500 символов")
		return
	}
	if err := h.db.UpdateDonationStatus(c.Request.Context(), id, req.Status, reason, actorOf(c)); err != nil {
		h.writeDonationError(c, err, "не удалось обновить статус")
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
	logo, err := h.db.DeleteDonation(c.Request.Context(), id, actorOf(c))
	if err != nil {
		h.writeDonationError(c, err, "не удалось удалить донат")
		return
	}
	if logo != "" {
		_ = os.Remove(filepath.Join(h.cfg.UploadDir, filepath.FromSlash(logo)))
	}
	mw.WriteJSON(c, http.StatusOK, gin.H{"deleted": true})
}

func (h *Handler) AdminListDonationEvents(c *gin.Context) {
	list, err := h.db.ListDonationEvents(c.Request.Context(), h.currentConferenceID(c))
	if err != nil {
		h.writeDonationError(c, err, "не удалось загрузить журнал")
		return
	}
	mw.WriteJSON(c, http.StatusOK, list)
}

func (h *Handler) AdminGetDonationReport(c *gin.Context) {
	report, err := h.db.GetDonationReport(c.Request.Context(), h.currentConferenceID(c), true)
	if err != nil {
		h.writeDonationError(c, err, "не удалось загрузить расходы")
		return
	}
	mw.WriteJSON(c, http.StatusOK, report)
}

func (h *Handler) AdminCreateDonationExpense(c *gin.Context) {
	var req struct {
		SectionID   int64  `json:"sectionId"`
		Amount      int    `json:"amount"`
		Purpose     string `json:"purpose"`
		Recipient   string `json:"recipient"`
		DocumentRef string `json:"documentRef"`
		SpentOn     string `json:"spentOn"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_JSON", "неверный формат запроса")
		return
	}
	purpose, recipient, document := strings.TrimSpace(req.Purpose), strings.TrimSpace(req.Recipient), strings.TrimSpace(req.DocumentRef)
	_, dateErr := time.Parse("2006-01-02", req.SpentOn)
	var problem string
	switch {
	case req.Amount <= 0 || req.Amount > 100000000:
		problem = "укажите сумму расхода"
	case purpose == "" || utf8.RuneCountInString(purpose) > 300:
		problem = "укажите, на что потрачены деньги (до 300 символов)"
	case utf8.RuneCountInString(recipient) > 200:
		problem = "получатель длиннее 200 символов"
	case utf8.RuneCountInString(document) > 120:
		problem = "номер документа длиннее 120 символов"
	case dateErr != nil:
		problem = "укажите дату расхода"
	}
	if problem != "" {
		mw.WriteError(c, http.StatusBadRequest, "VALIDATION_ERROR", problem)
		return
	}
	e := &models.DonationExpense{SectionID: req.SectionID, Amount: req.Amount, Purpose: purpose, SpentOn: req.SpentOn}
	if recipient != "" {
		e.Recipient = &recipient
	}
	if document != "" {
		e.DocumentRef = &document
	}
	if err := h.db.CreateDonationExpense(c.Request.Context(), h.currentConferenceID(c), e, actorOf(c)); err != nil {
		h.writeDonationError(c, err, "не удалось сохранить расход")
		return
	}
	mw.WriteJSON(c, http.StatusCreated, e)
}

func (h *Handler) AdminVoidDonationExpense(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_ID", "неверный ID расхода")
		return
	}
	var req struct {
		Reason string `json:"reason"`
	}
	_ = c.ShouldBindJSON(&req)
	reason := strings.TrimSpace(req.Reason)
	if reason == "" || utf8.RuneCountInString(reason) > 500 {
		mw.WriteError(c, http.StatusBadRequest, "REASON_REQUIRED", "укажите причину отмены (до 500 символов)")
		return
	}
	if err := h.db.VoidDonationExpense(c.Request.Context(), h.currentConferenceID(c), id, reason, actorOf(c)); err != nil {
		h.writeDonationError(c, err, "не удалось отменить расход")
		return
	}
	mw.WriteJSON(c, http.StatusOK, gin.H{"id": id})
}

// AdminExportDonations returns every donation as CSV for reconciliation with the bank statement.
func (h *Handler) AdminExportDonations(c *gin.Context) {
	ctx := c.Request.Context()
	confID := h.currentConferenceID(c)
	list, err := h.db.ListAdminDonations(ctx, confID, "", 0, 0)
	if err != nil {
		h.writeDonationError(c, err, "не удалось выгрузить взносы")
		return
	}

	bishkek := time.FixedZone("Asia/Bishkek", 6*60*60)
	at := func(t *time.Time) string {
		if t == nil {
			return ""
		}
		return t.In(bishkek).Format("2006-01-02 15:04")
	}
	text := func(s *string) string {
		if s == nil {
			return ""
		}
		return models.CSVSafe(*s)
	}
	statuses := map[string]string{"pending": "ожидает проверки", "confirmed": "подтверждён", "rejected": "отклонён"}

	var buf bytes.Buffer
	buf.WriteString("\ufeff") // lets Excel recognise UTF-8
	w := csv.NewWriter(&buf)
	w.Comma = ';'
	_ = w.Write([]string{"Код", "Создан", "Секция", "Сумма", "Валюта", "Способ", "Номер чека", "Жертвователь", "Кто", "Организация",
		"Контакт", "Имя на сайте", "Статус", "Донор сообщил о переводе", "Подтверждён", "Оферта принята", "Согласие на данные", "Согласие на публикацию", "Версия условий"})
	for _, d := range list {
		shown := "да"
		if d.IsAnonymous {
			shown = "нет"
		}
		_ = w.Write([]string{fmt.Sprintf("DON-%d", d.ID), at(&d.CreatedAt), models.CSVSafe(d.SectionTitle), strconv.Itoa(d.Amount), d.Currency,
			d.PaymentMethod, text(d.PaymentReference), models.CSVSafe(d.DonorName), text(d.DonorRole), text(d.DonorOrg), text(d.DonorContact), shown,
			statuses[d.Status], at(d.ReportedAt), at(d.ConfirmedAt), at(d.OfferAcceptedAt), at(d.DataConsentAt), at(d.PublishConsentAt), text(d.TermsVersion)})
	}
	w.Flush()
	if err := w.Error(); err != nil {
		h.writeDonationError(c, err, "не удалось выгрузить взносы")
		return
	}
	// The file holds personal data, so the journal records who took it
	if err := h.db.LogDonationEvent(ctx, confID, actorOf(c), "export", map[string]int{"rows": len(list)}); err != nil {
		h.writeDonationError(c, err, "не удалось выгрузить взносы")
		return
	}
	c.Header("Content-Disposition", `attachment; filename="donations.csv"`)
	c.Header("Cache-Control", "no-store")
	c.Data(http.StatusOK, "text/csv; charset=utf-8", buf.Bytes())
}
