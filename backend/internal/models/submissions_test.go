package models

import (
	"testing"
	"time"
)

func TestSubmissionsOpen(t *testing.T) {
	at := func(s string) time.Time {
		v, err := time.Parse(time.RFC3339, s)
		if err != nil {
			t.Fatal(err)
		}
		return v
	}
	for _, tc := range []struct {
		until, now string
		want       bool
	}{
		{"2027-03-01", "2027-03-01T23:59:00+06:00", true}, // the last day counts in full
		{"2027-03-01", "2027-03-02T00:00:00+06:00", false},
		{"2027-03-01", "2027-03-01T18:30:00Z", false}, // already March 2 in Bishkek
		{"", "2026-11-10T12:00:00+06:00", true},       // settings saved before the field existed
		{"", "2026-12-25T12:00:00+06:00", false},
	} {
		s := ScheduleSettings{SubmissionsUntil: tc.until}
		if got := s.SubmissionsOpen(at(tc.now)); got != tc.want {
			t.Errorf("until %q at %s: got %v, want %v", tc.until, tc.now, got, tc.want)
		}
	}
}

func TestScheduleRejectsBadSubmissionsDate(t *testing.T) {
	s := DefaultScheduleSettings()
	s.SubmissionsUntil = "10.11.2026"
	if s.Validate() == nil {
		t.Error("expected an error")
	}
}
