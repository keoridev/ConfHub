package models

import (
	"strings"
	"testing"
)

func readySettings() DonationSettings {
	return DonationSettings{
		Enabled: true, RecipientName: "Учреждение «Университет»", RecipientINN: "01234567890123",
		RecipientAddress: "г. Бишкек", Contact: "help@example.com", LeftoverRule: "В фонд другой секции",
		DataRetention: "5 лет", DataLocation: "Кыргызстан", BankDetails: "р/с 1",
		EntityAccounts: true, LegalReviewed: true,
	}
}

func TestDonationsAreOffByDefault(t *testing.T) {
	s := DefaultDonationSettings()
	if s.Accepting() {
		t.Fatal("default settings must not accept donations")
	}
}

func TestEnablingRequiresLegalDetails(t *testing.T) {
	ok := readySettings()
	if err := ok.Normalize(); err != nil || !ok.Accepting() {
		t.Fatalf("complete settings rejected: %v", err)
	}
	for name, spoil := range map[string]func(*DonationSettings){
		"committee is not a legal entity": func(s *DonationSettings) { s.RecipientName = "Оргкомитет конференции МУИТ" },
		"short INN":                       func(s *DonationSettings) { s.RecipientINN = "123" },
		"no leftover rule":                func(s *DonationSettings) { s.LeftoverRule = "  " },
		"no account":                      func(s *DonationSettings) { s.BankDetails = "" },
		"personal accounts":               func(s *DonationSettings) { s.EntityAccounts = false },
		"not reviewed":                    func(s *DonationSettings) { s.LegalReviewed = false },
	} {
		s := readySettings()
		spoil(&s)
		if err := s.Normalize(); err == nil {
			t.Errorf("%s: expected an error", name)
		}
		s.Enabled = false
		if err := s.Normalize(); err != nil {
			t.Errorf("%s: a switched-off draft must be savable: %v", name, err)
		}
	}
}

func TestPublicSettingsHideRequisitesWhenClosed(t *testing.T) {
	s := readySettings()
	s.LegalReviewed = false // e.g. settings saved before these rules existed
	s.MBankPhone = "+996 555"
	p := s.Public()
	if p.Enabled || p.MBankPhone != "" || p.BankDetails != "" {
		t.Fatalf("requisites leaked: %+v", p)
	}
	if s.MBankPhone == "" {
		t.Fatal("original settings were changed")
	}
}

func TestTermsVersionFollowsLegalDetails(t *testing.T) {
	a, b := readySettings(), readySettings()
	b.Instructions = "другая инструкция"
	if a.CurrentTermsVersion() != b.CurrentTermsVersion() {
		t.Error("instructions are not part of the terms")
	}
	b.LeftoverRule = "Вернуть донорам"
	if a.CurrentTermsVersion() == b.CurrentTermsVersion() {
		t.Error("a new leftover rule must change the version")
	}
	if !strings.HasPrefix(a.CurrentTermsVersion(), DonationTermsText) {
		t.Error("version must name the wording")
	}
}

func TestCSVSafe(t *testing.T) {
	for in, want := range map[string]string{"": "", "Асан": "Асан", "=1+1": "'=1+1", "+996555": "'+996555", "@x": "'@x"} {
		if got := CSVSafe(in); got != want {
			t.Errorf("CSVSafe(%q) = %q, want %q", in, got, want)
		}
	}
}
