package models

import (
	"fmt"
	"net/url"
	"strings"
	"time"
)

// PushSubscription is what the browser gives when a person allows notifications.
type PushSubscription struct {
	Endpoint string `json:"endpoint"`
	Keys     struct {
		P256dh string `json:"p256dh"`
		Auth   string `json:"auth"`
	} `json:"keys"`
}

// The server sends requests to the address the browser supplies, so only real push services pass.
var pushHosts = []string{
	"fcm.googleapis.com", "android.googleapis.com", ".push.services.mozilla.com",
	".push.apple.com", ".notify.windows.com",
}

func (p *PushSubscription) Validate() error {
	u, err := url.Parse(p.Endpoint)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" || len(p.Endpoint) > 1000 {
		return fmt.Errorf("неверный адрес уведомлений")
	}
	host := strings.ToLower(u.Hostname())
	known := false
	for _, h := range pushHosts {
		if host == h || (strings.HasPrefix(h, ".") && strings.HasSuffix(host, h)) {
			known = true
		}
	}
	if !known {
		return fmt.Errorf("этот браузер не поддерживается для уведомлений")
	}
	if p.Keys.P256dh == "" || p.Keys.Auth == "" || len(p.Keys.P256dh) > 200 || len(p.Keys.Auth) > 100 {
		return fmt.Errorf("неверные ключи уведомлений")
	}
	return nil
}

type TalkReminder struct {
	TalkID      int64 `json:"talkId"`
	LeadMinutes int   `json:"leadMinutes"`
}

// DueReminder is a reminder whose time has come, with what is needed to write the message.
type DueReminder struct {
	ID           int64
	TalkID       int64
	Title        string
	SpeakerName  string
	RoomName     string
	StartTime    time.Time
	Subscription PushSubscription
}

// Message returns the notification title and text; minutes are counted from now, not from the setting.
func (r *DueReminder) Message(now time.Time, loc *time.Location) (title, body string) {
	left := r.StartTime.Sub(now)
	minutes := int((left + 30*time.Second) / time.Minute)
	switch {
	case minutes < 1:
		title = "Доклад начинается"
	case minutes < 60:
		title = fmt.Sprintf("Доклад через %d мин", minutes)
	default:
		title = "Доклад " + r.StartTime.In(loc).Format("02.01 в 15:04")
	}
	parts := []string{r.StartTime.In(loc).Format("15:04")}
	if r.RoomName != "" {
		parts = append(parts, r.RoomName)
	}
	parts = append(parts, r.SpeakerName)
	return title, r.Title + "\n" + strings.Join(parts, ", ")
}
