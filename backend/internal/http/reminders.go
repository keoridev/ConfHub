package handler

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	mw "confapp/internal/middleware"
	"confapp/internal/models"
)

// AdminUpdateConferencePage saves the names, dates, stages, colours and block order of the site.
func (h *Handler) AdminUpdateConferencePage(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_PARAM", "неверный id")
		return
	}
	var page models.ConferencePage
	if err := c.ShouldBindJSON(&page); err != nil {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_JSON", "неверный формат")
		return
	}
	if err := page.Validate(); err != nil {
		mw.WriteError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}
	found, err := h.db.UpdateConferencePage(c.Request.Context(), id, &page)
	if err != nil {
		h.logger.Error("update conference page", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "INTERNAL", "ошибка сохранения")
		return
	}
	if !found {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "конференция не найдена")
		return
	}
	mw.WriteJSON(c, http.StatusOK, page)
}

// ── Talk reminders: no account needed, the browser subscription is the identity ──

func (h *Handler) GetPushKey(c *gin.Context) {
	public, _, err := h.svc.PushKeys(c.Request.Context())
	if err != nil {
		h.logger.Error("push keys", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "INTERNAL", "уведомления сейчас недоступны")
		return
	}
	mw.WriteJSON(c, http.StatusOK, gin.H{"publicKey": public})
}

func (h *Handler) SaveReminder(c *gin.Context) {
	talkID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_PARAM", "неверный id")
		return
	}
	var req struct {
		Subscription models.PushSubscription `json:"subscription"`
		LeadMinutes  int                     `json:"leadMinutes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_JSON", "неверный формат")
		return
	}
	if err := req.Subscription.Validate(); err != nil {
		mw.WriteError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}
	if req.LeadMinutes < 1 || req.LeadMinutes > 7*24*60 {
		mw.WriteError(c, http.StatusBadRequest, "VALIDATION_ERROR", "напомнить можно от 1 минуты до 7 дней до начала")
		return
	}
	talk, err := h.db.GetTalkWithJoins(c.Request.Context(), talkID)
	if err != nil || talk == nil || talk.Status != "approved" {
		mw.WriteError(c, http.StatusNotFound, "NOT_FOUND", "доклад не найден")
		return
	}
	saved, err := h.db.SaveReminder(c.Request.Context(), talkID, req.Subscription, req.LeadMinutes)
	if err != nil {
		h.logger.Error("save reminder", "error", err)
		mw.WriteError(c, http.StatusInternalServerError, "INTERNAL", "не удалось сохранить напоминание")
		return
	}
	if !saved {
		mw.WriteError(c, http.StatusConflict, "REMINDER_LIMIT", "слишком много напоминаний в этом браузере")
		return
	}
	mw.WriteJSON(c, http.StatusOK, models.TalkReminder{TalkID: talkID, LeadMinutes: req.LeadMinutes})
}

type endpointRequest struct {
	Endpoint string `json:"endpoint" binding:"required,max=1000"`
}

func (h *Handler) DeleteReminder(c *gin.Context) {
	talkID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	var req endpointRequest
	if err != nil || c.ShouldBindJSON(&req) != nil {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_JSON", "неверный формат")
		return
	}
	if err := h.db.DeleteReminder(c.Request.Context(), talkID, req.Endpoint); err != nil {
		mw.WriteError(c, http.StatusInternalServerError, "INTERNAL", "не удалось убрать напоминание")
		return
	}
	mw.WriteJSON(c, http.StatusOK, gin.H{"status": "deleted"})
}

// ListReminders is a POST: the subscription address is a secret and must not end up in access logs.
func (h *Handler) ListReminders(c *gin.Context) {
	var req endpointRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		mw.WriteError(c, http.StatusBadRequest, "INVALID_JSON", "неверный формат")
		return
	}
	list, err := h.db.ListReminders(c.Request.Context(), req.Endpoint)
	if err != nil {
		mw.WriteError(c, http.StatusInternalServerError, "INTERNAL", "не удалось загрузить напоминания")
		return
	}
	mw.WriteJSON(c, http.StatusOK, list)
}
