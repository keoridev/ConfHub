package models

import (
	"fmt"
	"strings"
	"time"
	"unicode/utf8"
)

// DonationSettings holds conference-wide payment instructions and requisites
// (e.g. ЭлQR, MBank, O!Деньги, bank account) displayed to donors.
type DonationSettings struct {
	Enabled       bool   `json:"enabled"`
	RecipientName string `json:"recipientName"`
	MBankPhone    string `json:"mbankPhone"`
	ODengiPhone   string `json:"odengiPhone"`
	ElQRPayload   string `json:"elqrPayload"`  // optional payment link or QR payload
	QRImageURL    string `json:"qrImageUrl"`   // optional URL to uploaded ЭлQR image
	BankDetails   string `json:"bankDetails"`  // optional bank account / БИК / ИНН
	Instructions  string `json:"instructions"` // custom note shown to donors

	// Legal details inserted into the public offer and the privacy policy
	RecipientINN     string `json:"recipientInn"`
	RecipientAddress string `json:"recipientAddress"`
	Contact          string `json:"contact"`        // questions, refunds, personal data requests
	LeftoverRule     string `json:"leftoverRule"`   // where unspent money goes
	DataRetention    string `json:"dataRetention"`  // how long donor data is kept
	DataLocation     string `json:"dataLocation"`   // where the server is
	EntityAccounts   bool   `json:"entityAccounts"` // accounts and QR belong to the legal entity
	LegalReviewed    bool   `json:"legalReviewed"`  // a lawyer approved the offer and the policy
	TermsVersion     string `json:"termsVersion"`   // computed by the server
}

// DefaultDonationSettings keeps donations off until the organisers fill in the recipient.
func DefaultDonationSettings() DonationSettings {
	return DonationSettings{
		Enabled:       false,
		RecipientName: "",
		MBankPhone:    "",
		ODengiPhone:   "",
		ElQRPayload:   "",
		QRImageURL:    "",
		BankDetails:   "",
		Instructions:  "",
	}
}

// DonationQRPath is the public prefix of QR pictures uploaded by an admin.
const DonationQRPath = "/api/donations/qr/"

// Normalize trims and validates donation settings fields.
func (s *DonationSettings) Normalize() error {
	s.RecipientName = strings.TrimSpace(s.RecipientName)
	s.MBankPhone = strings.TrimSpace(s.MBankPhone)
	s.ODengiPhone = strings.TrimSpace(s.ODengiPhone)
	s.ElQRPayload = strings.TrimSpace(s.ElQRPayload)
	s.QRImageURL = strings.TrimSpace(s.QRImageURL)
	s.BankDetails = strings.TrimSpace(s.BankDetails)
	s.Instructions = strings.TrimSpace(s.Instructions)
	s.RecipientINN = strings.TrimSpace(s.RecipientINN)
	for _, f := range []struct {
		value *string
		max   int
		name  string
	}{
		{&s.RecipientINN, 14, "ИНН"},
		{&s.RecipientAddress, 300, "адрес получателя"},
		{&s.Contact, 200, "контакт"},
		{&s.LeftoverRule, 1000, "правило об остатке"},
		{&s.DataRetention, 200, "срок хранения данных"},
		{&s.DataLocation, 200, "место хранения данных"},
	} {
		*f.value = strings.TrimSpace(*f.value)
		if utf8.RuneCountInString(*f.value) > f.max {
			return fmt.Errorf("%s: не больше %d символов", f.name, f.max)
		}
	}

	if utf8.RuneCountInString(s.RecipientName) > 200 {
		return fmt.Errorf("получатель длиннее 200 символов")
	}
	if utf8.RuneCountInString(s.MBankPhone) > 60 {
		return fmt.Errorf("номер MBank длиннее 60 символов")
	}
	if utf8.RuneCountInString(s.ODengiPhone) > 60 {
		return fmt.Errorf("номер О!Деньги длиннее 60 символов")
	}
	if utf8.RuneCountInString(s.ElQRPayload) > 1000 {
		return fmt.Errorf("ссылка ЭлQR длиннее 1000 символов")
	}
	if s.ElQRPayload != "" && !strings.HasPrefix(s.ElQRPayload, "https://") && !strings.HasPrefix(s.ElQRPayload, "http://") {
		return fmt.Errorf("ссылка ЭлQR должна начинаться с http:// или https://")
	}
	if utf8.RuneCountInString(s.QRImageURL) > 1000 {
		return fmt.Errorf("URL QR-кода длиннее 1000 символов")
	}
	if s.QRImageURL != "" && !strings.HasPrefix(s.QRImageURL, DonationQRPath) && !strings.HasPrefix(s.QRImageURL, "https://") && !strings.HasPrefix(s.QRImageURL, "http://") {
		return fmt.Errorf("URL QR-кода должен начинаться с http:// или https://")
	}
	if utf8.RuneCountInString(s.BankDetails) > 1000 {
		return fmt.Errorf("банковские реквизиты длиннее 1000 символов")
	}
	if utf8.RuneCountInString(s.Instructions) > 1500 {
		return fmt.Errorf("инструкция длиннее 1500 символов")
	}
	s.TermsVersion = s.CurrentTermsVersion()
	if missing := s.MissingForLaunch(); s.Enabled && len(missing) > 0 {
		return fmt.Errorf("чтобы включить приём, заполните: %s", strings.Join(missing, "; "))
	}
	return nil
}

// Donation represents a sponsorship / donation contribution to a specific conference section.
type Donation struct {
	ID               int64      `json:"id"`
	SectionID        int64      `json:"sectionId"`
	SectionTitle     string     `json:"sectionTitle,omitempty"`
	DonorName        string     `json:"donorName"`
	DonorRole        *string    `json:"donorRole,omitempty"`
	DonorOrg         *string    `json:"donorOrg,omitempty"`
	DonorLogoStored  *string    `json:"-"`
	DonorLogoURL     *string    `json:"donorLogoUrl,omitempty"`
	DonorContact     *string    `json:"donorContact,omitempty"`
	Amount           int        `json:"amount"`
	Currency         string     `json:"currency"`
	PaymentMethod    string     `json:"paymentMethod"`
	PaymentReference *string    `json:"paymentReference,omitempty"`
	Message          *string    `json:"message,omitempty"`
	IsAnonymous      bool       `json:"isAnonymous"`
	Status           string     `json:"status"` // pending, confirmed, rejected
	CreatedAt        time.Time  `json:"createdAt"`
	ConfirmedAt      *time.Time `json:"confirmedAt,omitempty"`
	ReportedAt       *time.Time `json:"reportedAt,omitempty"` // the donor said the money was sent
	TrackToken       string     `json:"trackToken,omitempty"` // returned once, to the donor
	TermsVersion     *string    `json:"termsVersion,omitempty"`
	OfferAcceptedAt  *time.Time `json:"offerAcceptedAt,omitempty"`
	DataConsentAt    *time.Time `json:"dataConsentAt,omitempty"`
	PublishConsentAt *time.Time `json:"publishConsentAt,omitempty"`
	FirstConfirmedAt *time.Time `json:"firstConfirmedAt,omitempty"` // set once; such a record cannot be deleted
}

// TrackedDonation is what a donor sees about their own contribution.
type TrackedDonation struct {
	ID               int64      `json:"id"`
	SectionID        int64      `json:"sectionId"`
	SectionTitle     string     `json:"sectionTitle"`
	Amount           int        `json:"amount"`
	PaymentMethod    string     `json:"paymentMethod"`
	PaymentReference *string    `json:"paymentReference,omitempty"`
	Status           string     `json:"status"`
	CreatedAt        time.Time  `json:"createdAt"`
	ReportedAt       *time.Time `json:"reportedAt,omitempty"`
}

// PublicDonation is the sanitized donation entry returned publicly (no private contact info).
type PublicDonation struct {
	ID           int64     `json:"id"`
	SectionID    int64     `json:"sectionId"`
	SectionTitle string    `json:"sectionTitle"`
	DonorName    string    `json:"donorName"`
	DonorRole    *string   `json:"donorRole,omitempty"`
	DonorOrg     *string   `json:"donorOrg,omitempty"`
	DonorLogoURL *string   `json:"donorLogoUrl,omitempty"`
	Amount       int       `json:"amount"`
	Currency     string    `json:"currency"`
	Message      *string   `json:"message,omitempty"`
	IsAnonymous  bool      `json:"isAnonymous"`
	CreatedAt    time.Time `json:"createdAt"`
}

// SectionDonationStats aggregates donation totals per section.
type SectionDonationStats struct {
	SectionID      int64   `json:"sectionId"`
	SectionTitle   string  `json:"sectionTitle"`
	Supervisor     *string `json:"supervisor,omitempty"`
	GoalAmount     int     `json:"goalAmount"`
	RaisedAmount   int     `json:"raisedAmount"`
	ConfirmedCount int     `json:"confirmedCount"`
	PendingAmount  int     `json:"pendingAmount"`
	PendingCount   int     `json:"pendingCount"`
}

// DonationSummary is the public overview of all section prize funds.
type DonationSummary struct {
	TotalRaised     int                    `json:"totalRaised"`
	TotalConfirmed  int                    `json:"totalConfirmed"`
	Sections        []SectionDonationStats `json:"sections"`
	RecentDonations []PublicDonation       `json:"recentDonations"`
	Settings        DonationSettings       `json:"settings"`
}
