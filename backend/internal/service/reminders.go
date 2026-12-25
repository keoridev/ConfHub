package service

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"time"

	webpush "github.com/SherClockHolmes/webpush-go"

	"confapp/internal/models"
)

const reminderCheckEvery = 20 * time.Second

var pushClient = &http.Client{
	Timeout: 10 * time.Second,
	// Push services never redirect; following one could lead to an internal address
	CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
}

// PushKeys returns the notification key pair of this site, creating it on first use.
func (s *Service) PushKeys(ctx context.Context) (public, private string, err error) {
	newPrivate, newPublic, err := webpush.GenerateVAPIDKeys()
	if err != nil {
		return "", "", err
	}
	return s.DB.PushKeys(ctx, newPublic, newPrivate)
}

// RunReminders sends talk reminders until ctx is cancelled.
func (s *Service) RunReminders(ctx context.Context) {
	ticker := time.NewTicker(reminderCheckEvery)
	defer ticker.Stop()
	for {
		if err := s.sendDueReminders(ctx); err != nil && ctx.Err() == nil {
			slog.Error("reminders failed", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func (s *Service) sendDueReminders(ctx context.Context) error {
	due, err := s.DB.ClaimDueReminders(ctx)
	if err != nil || len(due) == 0 {
		return err
	}
	public, private, err := s.PushKeys(ctx)
	if err != nil {
		return err
	}

	// A popular talk can have hundreds of listeners: send in parallel, but not all at once
	var wg sync.WaitGroup
	slots := make(chan struct{}, 16)
	for _, r := range due {
		wg.Add(1)
		slots <- struct{}{}
		go func() {
			defer func() { <-slots; wg.Done() }()
			title, body := r.Message(time.Now(), s.Loc)
			gone, err := sendPush(ctx, r.Subscription, pushMessage{
				Title: title, Body: body, URL: fmt.Sprintf("/talk/%d", r.TalkID), Tag: fmt.Sprintf("talk-%d", r.TalkID),
			}, s.pushSubject(), public, private, time.Until(r.StartTime))
			if gone {
				err = s.DB.ForgetPushEndpoint(ctx, r.Subscription.Endpoint)
			} else if err != nil {
				slog.Warn("reminder not delivered", "talkId", r.TalkID, "error", err)
				err = s.DB.ReleaseReminder(ctx, r.ID, r.StartTime)
			}
			if err != nil {
				slog.Error("reminder state not saved", "error", err)
			}
		}()
	}
	wg.Wait()
	return nil
}

type pushMessage struct {
	Title string `json:"title"`
	Body  string `json:"body"`
	URL   string `json:"url"`
	Tag   string `json:"tag"`
}

// sendPush reports gone when the browser has dropped the subscription for good.
func sendPush(ctx context.Context, sub models.PushSubscription, msg pushMessage, subject, public, private string, ttl time.Duration) (gone bool, err error) {
	payload, err := json.Marshal(msg)
	if err != nil {
		return false, err
	}
	res, err := webpush.SendNotificationWithContext(ctx, payload,
		&webpush.Subscription{Endpoint: sub.Endpoint, Keys: webpush.Keys{P256dh: sub.Keys.P256dh, Auth: sub.Keys.Auth}},
		&webpush.Options{
			HTTPClient:      pushClient,
			Subscriber:      subject,
			VAPIDPublicKey:  public,
			VAPIDPrivateKey: private,
			TTL:             max(int(ttl.Seconds()), 60),
			Urgency:         webpush.UrgencyHigh,
		})
	if err != nil {
		return false, err
	}
	defer res.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(res.Body, 4096))
	switch {
	case res.StatusCode == http.StatusNotFound || res.StatusCode == http.StatusGone:
		return true, nil
	case res.StatusCode >= 300:
		return false, fmt.Errorf("push service answered %d", res.StatusCode)
	}
	return false, nil
}

// pushSubject is the contact push services require: the public address of the site.
func (s *Service) pushSubject() string {
	for _, o := range s.Config.CORSOrigins {
		if strings.HasPrefix(o, "https://") {
			return o
		}
	}
	return "https://localhost"
}
