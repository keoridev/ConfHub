package models

import (
	"strings"
	"testing"
	"time"
)

func validPage() ConferencePage {
	return ConferencePage{
		Name: " Весенняя школа ", ShortName: "Школа 2027", StartsOn: "2027-04-01", StartTime: "09:30", EndsOn: "2027-04-03",
		Theme:  "cobalt",
		Stages: []PageStage{{Title: "Приём", From: "2027-02-01", To: "2027-03-01"}},
		Blocks: []PageBlock{{ID: "sections", Visible: true}, {ID: "unknown", Visible: true}, {ID: "sections"}, {ID: "stages"}},
	}
}

func TestConferencePageNormalised(t *testing.T) {
	p := validPage()
	if err := p.Validate(); err != nil {
		t.Fatal(err)
	}
	if p.Name != "Весенняя школа" {
		t.Errorf("name not trimmed: %q", p.Name)
	}
	var order []string
	for _, b := range p.Blocks {
		order = append(order, b.ID)
	}
	if got := strings.Join(order, " "); got != "sections stages organizers support" {
		t.Errorf("blocks = %s", got)
	}
	if p.Blocks[1].Visible {
		t.Error("hidden block became visible")
	}
	start, end := p.Period()
	if start.UTC().Format(time.RFC3339) != "2027-04-01T03:30:00Z" || end.UTC().Format(time.RFC3339) != "2027-04-03T17:59:59Z" {
		t.Errorf("period = %s .. %s", start.UTC(), end.UTC())
	}
}

func TestConferencePageRejects(t *testing.T) {
	for name, change := range map[string]func(*ConferencePage){
		"empty name":     func(p *ConferencePage) { p.Name = "  " },
		"long short":     func(p *ConferencePage) { p.ShortName = strings.Repeat("я", 41) },
		"unknown theme":  func(p *ConferencePage) { p.Theme = "red; background:url(x)" },
		"reversed dates": func(p *ConferencePage) { p.EndsOn = "2027-03-31" },
		"bad time":       func(p *ConferencePage) { p.StartTime = "9 утра" },
		"stage no dates": func(p *ConferencePage) { p.Stages[0].To = "" },
	} {
		p := validPage()
		change(&p)
		if p.Validate() == nil {
			t.Errorf("%s: expected an error", name)
		}
	}
}

func TestPushSubscriptionOnlyKnownServices(t *testing.T) {
	for endpoint, ok := range map[string]bool{
		"https://fcm.googleapis.com/fcm/send/abc":                true,
		"https://updates.push.services.mozilla.com/wpush/v2/abc": true,
		"https://web.push.apple.com/abc":                         true,
		"http://fcm.googleapis.com/fcm/send/abc":                 false,
		"https://127.0.0.1/abc":                                  false,
		"https://db:5432/abc":                                    false,
		"https://fcm.googleapis.com.evil.example/abc":            false,
		"https://evil.example/fcm.googleapis.com":                false,
		"https://fcm.googleapis.com@evil.example/abc":            false,
		"https://fcm.googleapis.com:8443/abc":                    false,
		"https://evilfcm.googleapis.com/abc":                     false,
	} {
		s := PushSubscription{Endpoint: endpoint}
		s.Keys.P256dh, s.Keys.Auth = "k", "a"
		if got := s.Validate() == nil; got != ok {
			t.Errorf("%s: got %v, want %v", endpoint, got, ok)
		}
	}
}

func TestReminderMessage(t *testing.T) {
	loc := time.FixedZone("Asia/Bishkek", 6*60*60)
	start := time.Date(2027, 4, 1, 10, 20, 0, 0, loc)
	r := DueReminder{Title: "Нейросети", SpeakerName: "Иванов И.", RoomName: "Ауд. 305", StartTime: start}
	title, body := r.Message(start.Add(-15*time.Minute), loc)
	if title != "Доклад через 15 мин" || body != "Нейросети\n10:20, Ауд. 305, Иванов И." {
		t.Errorf("got %q / %q", title, body)
	}
	if title, _ = r.Message(start.Add(-24*time.Hour), loc); title != "Доклад 01.04 в 10:20" {
		t.Errorf("day before: %q", title)
	}
}
