package models

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"regexp"
	"strings"
	"time"
)

// DonationTermsText is bumped whenever the wording of the offer or the privacy policy changes
// in frontend/src/pages/support-page/ui/legal.
const DonationTermsText = "2026-12-24"

var innPattern = regexp.MustCompile(`^\d{14}$`)

// CurrentTermsVersion identifies the exact terms a donor sees: the wording plus the
// recipient's details that are inserted into it.
func (s *DonationSettings) CurrentTermsVersion() string {
	sum := sha256.Sum256([]byte(strings.Join([]string{
		s.RecipientName, s.RecipientINN, s.RecipientAddress, s.Contact,
		s.LeftoverRule, s.DataRetention, s.DataLocation,
	}, "\x00")))
	return DonationTermsText + "-" + hex.EncodeToString(sum[:4])
}

// MissingForLaunch lists what still has to be filled in before money may be accepted.
func (s *DonationSettings) MissingForLaunch() []string {
	missing := []string{}
	need := func(ok bool, what string) {
		if !ok {
			missing = append(missing, what)
		}
	}
	// An organising committee is not a legal entity and cannot receive donations
	need(s.RecipientName != "" && !strings.HasPrefix(strings.ToLower(s.RecipientName), "оргкомитет"),
		"полное название юрлица-получателя")
	need(innPattern.MatchString(s.RecipientINN), "ИНН получателя (14 цифр)")
	need(s.RecipientAddress != "", "адрес получателя")
	need(s.Contact != "", "контакт для вопросов и возвратов")
	need(s.LeftoverRule != "", "правило об остатке средств")
	need(s.DataRetention != "", "срок хранения данных")
	need(s.DataLocation != "", "место хранения данных")
	need(s.QRImageURL != "" || s.ElQRPayload != "" || s.MBankPhone != "" || s.ODengiPhone != "" || s.BankDetails != "",
		"QR-код или счёт для перевода")
	need(s.EntityAccounts, "подтверждение, что счета и QR оформлены на юрлицо")
	need(s.LegalReviewed, "подтверждение, что юрист проверил оферту и политику")
	return missing
}

// Accepting reports whether donations may be taken right now.
func (s *DonationSettings) Accepting() bool {
	return s.Enabled && len(s.MissingForLaunch()) == 0
}

// Public is what visitors get: requisites are hidden while donations are not accepted.
func (s DonationSettings) Public() DonationSettings {
	s.TermsVersion = s.CurrentTermsVersion()
	if !s.Accepting() {
		s.Enabled = false
		s.MBankPhone, s.ODengiPhone, s.ElQRPayload, s.QRImageURL, s.BankDetails, s.Instructions = "", "", "", "", "", ""
	}
	return s
}

var (
	ErrDonationNotFound       = errors.New("взнос не найден")
	ErrDonationReasonRequired = errors.New("укажите причину отмены подтверждённого взноса")
	ErrDonationWasConfirmed   = errors.New("подтверждённый взнос нельзя удалить, его можно только отменить с причиной")
	ErrSectionNotFound        = errors.New("секция не найдена")
	ErrExpenseOverBalance     = errors.New("расход больше остатка фонда секции")
	ErrExpenseNotFound        = errors.New("расход не найден или уже отменён")
)

// Actor is the administrator who performed an action.
type Actor struct {
	ID    int64
	Login string
}

// DonationEvent is one entry of the append-only journal.
type DonationEvent struct {
	ID         int64           `json:"id"`
	DonationID *int64          `json:"donationId,omitempty"`
	ActorLogin string          `json:"actorLogin"`
	Action     string          `json:"action"`
	Reason     *string         `json:"reason,omitempty"`
	Details    json.RawMessage `json:"details,omitempty"`
	CreatedAt  time.Time       `json:"createdAt"`
}

// DonationExpense is money spent from a section's prize fund.
type DonationExpense struct {
	ID           int64      `json:"id"`
	SectionID    int64      `json:"sectionId"`
	SectionTitle string     `json:"sectionTitle"`
	Amount       int        `json:"amount"`
	Purpose      string     `json:"purpose"`
	Recipient    *string    `json:"recipient,omitempty"`
	DocumentRef  *string    `json:"documentRef,omitempty"` // admins only
	SpentOn      string     `json:"spentOn"`               // YYYY-MM-DD
	VoidedAt     *time.Time `json:"voidedAt,omitempty"`    // admins only
	VoidReason   *string    `json:"voidReason,omitempty"`  // admins only
}

// SectionFundReport shows what a section received and spent.
type SectionFundReport struct {
	SectionID    int64  `json:"sectionId"`
	SectionTitle string `json:"sectionTitle"`
	Raised       int    `json:"raised"`
	Spent        int    `json:"spent"`
	Balance      int    `json:"balance"`
}

// DonationReport is the public account of the prize funds.
type DonationReport struct {
	Sections []SectionFundReport `json:"sections"`
	Expenses []DonationExpense   `json:"expenses"`
}

// CSVSafe stops spreadsheet programs from running donor-supplied text as a formula.
func CSVSafe(s string) string {
	if s != "" && strings.ContainsRune("=+-@\t\r", rune(s[0])) {
		return "'" + s
	}
	return s
}
