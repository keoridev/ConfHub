package repo

import (
	"context"
	"encoding/json"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"confapp/internal/models"
)

type execer interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

func addDonationEvent(ctx context.Context, q execer, confID int64, donationID *int64, actor models.Actor, action, reason string, details any) error {
	var raw []byte
	if details != nil {
		var err error
		if raw, err = json.Marshal(details); err != nil {
			return err
		}
	}
	_, err := q.Exec(ctx, `
		INSERT INTO donation_events (conference_id, donation_id, actor_id, actor_login, action, reason, details)
		VALUES ($1, $2, $3, $4, $5, NULLIF($6, ''), $7)`,
		confID, donationID, actor.ID, actor.Login, action, reason, raw)
	return err
}

func (db *DB) LogDonationEvent(ctx context.Context, confID int64, actor models.Actor, action string, details any) error {
	return addDonationEvent(ctx, db.Pool, confID, nil, actor, action, "", details)
}

func (db *DB) GetDonationSettings(ctx context.Context, conferenceID int64) (models.DonationSettings, error) {
	var s *models.DonationSettings
	err := db.Pool.QueryRow(ctx, `SELECT donation_settings FROM conferences WHERE id = $1`, conferenceID).Scan(&s)
	if err != nil && err != pgx.ErrNoRows {
		return models.DonationSettings{}, err
	}
	if s == nil {
		return models.DefaultDonationSettings(), nil
	}
	return *s, nil
}

// GetSectionDonationSettings returns the settings of the conference the section belongs to.
func (db *DB) GetSectionDonationSettings(ctx context.Context, sectionID int64) (models.DonationSettings, bool, error) {
	var confID int64
	err := db.Pool.QueryRow(ctx, `SELECT conference_id FROM sections WHERE id = $1`, sectionID).Scan(&confID)
	if err == pgx.ErrNoRows {
		return models.DonationSettings{}, false, nil
	}
	if err != nil {
		return models.DonationSettings{}, false, err
	}
	s, err := db.GetDonationSettings(ctx, confID)
	return s, err == nil, err
}

// SectionHasMoneyRecords tells whether donations or expenses refer to the section.
func (db *DB) SectionHasMoneyRecords(ctx context.Context, id int64) (bool, error) {
	var exists bool
	err := db.Pool.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM donations WHERE section_id = $1)
		    OR EXISTS(SELECT 1 FROM donation_expenses WHERE section_id = $1)`, id).Scan(&exists)
	return exists, err
}

func (db *DB) UpdateDonationStatus(ctx context.Context, id int64, status, reason string, actor models.Actor) error {
	return pgx.BeginFunc(ctx, db.Pool, func(tx pgx.Tx) error {
		var from string
		var confID int64
		err := tx.QueryRow(ctx, `
			SELECT d.status, s.conference_id
			FROM donations d JOIN sections s ON s.id = d.section_id
			WHERE d.id = $1 FOR UPDATE OF d`, id).Scan(&from, &confID)
		if err == pgx.ErrNoRows {
			return models.ErrDonationNotFound
		}
		if err != nil {
			return err
		}
		if from == status {
			return nil
		}
		if from == "confirmed" && reason == "" {
			return models.ErrDonationReasonRequired
		}
		if _, err := tx.Exec(ctx, `
			UPDATE donations
			SET status = $2::text,
			    confirmed_at = CASE WHEN $2::text = 'confirmed' THEN NOW() END,
			    first_confirmed_at = CASE WHEN $2::text = 'confirmed' THEN COALESCE(first_confirmed_at, NOW()) ELSE first_confirmed_at END
			WHERE id = $1`, id, status); err != nil {
			return err
		}
		return addDonationEvent(ctx, tx, confID, &id, actor, "status", reason, map[string]string{"from": from, "to": status})
	})
}

// DeleteDonation removes a request that never turned into money (spam, a typo, a data removal request).
func (db *DB) DeleteDonation(ctx context.Context, id int64, actor models.Actor) (string, error) {
	var logo *string
	err := pgx.BeginFunc(ctx, db.Pool, func(tx pgx.Tx) error {
		var confID int64
		var amount int
		var status string
		var firstConfirmed *time.Time
		err := tx.QueryRow(ctx, `
			SELECT s.conference_id, d.amount, d.status, d.first_confirmed_at, d.donor_logo_stored
			FROM donations d JOIN sections s ON s.id = d.section_id
			WHERE d.id = $1 FOR UPDATE OF d`, id).Scan(&confID, &amount, &status, &firstConfirmed, &logo)
		if err == pgx.ErrNoRows {
			return models.ErrDonationNotFound
		}
		if err != nil {
			return err
		}
		if firstConfirmed != nil {
			return models.ErrDonationWasConfirmed
		}
		if _, err := tx.Exec(ctx, `DELETE FROM donations WHERE id = $1`, id); err != nil {
			return err
		}
		return addDonationEvent(ctx, tx, confID, &id, actor, "delete", "", map[string]any{"amount": amount, "status": status})
	})
	if err != nil || logo == nil {
		return "", err
	}
	return *logo, nil
}

func (db *DB) UpdateConferenceDonationSettings(ctx context.Context, conferenceID int64, settings *models.DonationSettings, actor models.Actor) (bool, error) {
	updated := false
	err := pgx.BeginFunc(ctx, db.Pool, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `UPDATE conferences SET donation_settings = $2 WHERE id = $1`, conferenceID, settings)
		if err != nil || tag.RowsAffected() == 0 {
			return err
		}
		updated = true
		// The full copy lets us restore the terms behind any terms_version
		return addDonationEvent(ctx, tx, conferenceID, nil, actor, "settings", "", settings)
	})
	return updated, err
}

func (db *DB) ListDonationEvents(ctx context.Context, conferenceID int64) ([]models.DonationEvent, error) {
	rows, err := db.Pool.Query(ctx, `
		SELECT id, donation_id, actor_login, action, reason, details, created_at
		FROM donation_events WHERE conference_id = $1
		ORDER BY id DESC LIMIT 200`, conferenceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	list := []models.DonationEvent{}
	for rows.Next() {
		var e models.DonationEvent
		var details []byte
		if err := rows.Scan(&e.ID, &e.DonationID, &e.ActorLogin, &e.Action, &e.Reason, &details, &e.CreatedAt); err != nil {
			return nil, err
		}
		e.Details = details
		list = append(list, e)
	}
	return list, rows.Err()
}

const sectionBalanceSQL = `
	SELECT COALESCE((SELECT SUM(amount) FROM donations WHERE section_id = $1 AND status = 'confirmed'), 0)
	     - COALESCE((SELECT SUM(amount) FROM donation_expenses WHERE section_id = $1 AND voided_at IS NULL), 0)`

func (db *DB) CreateDonationExpense(ctx context.Context, conferenceID int64, e *models.DonationExpense, actor models.Actor) error {
	return pgx.BeginFunc(ctx, db.Pool, func(tx pgx.Tx) error {
		// The row lock makes two simultaneous expenses see each other's result
		err := tx.QueryRow(ctx, `SELECT title FROM sections WHERE id = $1 AND conference_id = $2 FOR UPDATE`,
			e.SectionID, conferenceID).Scan(&e.SectionTitle)
		if err == pgx.ErrNoRows {
			return models.ErrSectionNotFound
		}
		if err != nil {
			return err
		}
		var balance int
		if err := tx.QueryRow(ctx, sectionBalanceSQL, e.SectionID).Scan(&balance); err != nil {
			return err
		}
		if e.Amount > balance {
			return models.ErrExpenseOverBalance
		}
		if err := tx.QueryRow(ctx, `
			INSERT INTO donation_expenses (section_id, amount, purpose, recipient, document_ref, spent_on)
			VALUES ($1, $2, $3, $4, $5, $6::text::date) RETURNING id`,
			e.SectionID, e.Amount, e.Purpose, e.Recipient, e.DocumentRef, e.SpentOn).Scan(&e.ID); err != nil {
			return err
		}
		return addDonationEvent(ctx, tx, conferenceID, nil, actor, "expense", "",
			map[string]any{"expenseId": e.ID, "sectionId": e.SectionID, "amount": e.Amount, "purpose": e.Purpose})
	})
}

func (db *DB) VoidDonationExpense(ctx context.Context, conferenceID, id int64, reason string, actor models.Actor) error {
	return pgx.BeginFunc(ctx, db.Pool, func(tx pgx.Tx) error {
		var amount int
		err := tx.QueryRow(ctx, `
			UPDATE donation_expenses e SET voided_at = NOW(), void_reason = $3
			FROM sections s
			WHERE e.id = $1 AND s.id = e.section_id AND s.conference_id = $2 AND e.voided_at IS NULL
			RETURNING e.amount`, id, conferenceID, reason).Scan(&amount)
		if err == pgx.ErrNoRows {
			return models.ErrExpenseNotFound
		}
		if err != nil {
			return err
		}
		return addDonationEvent(ctx, tx, conferenceID, nil, actor, "expense_void", reason,
			map[string]any{"expenseId": id, "amount": amount})
	})
}

// GetDonationReport returns fund totals and expenses. Internal fields and cancelled
// expenses are included only for admins.
func (db *DB) GetDonationReport(ctx context.Context, conferenceID int64, forAdmin bool) (*models.DonationReport, error) {
	report := &models.DonationReport{Sections: []models.SectionFundReport{}, Expenses: []models.DonationExpense{}}

	rows, err := db.Pool.Query(ctx, `
		SELECT s.id, s.title,
		       COALESCE((SELECT SUM(amount) FROM donations WHERE section_id = s.id AND status = 'confirmed'), 0),
		       COALESCE((SELECT SUM(amount) FROM donation_expenses WHERE section_id = s.id AND voided_at IS NULL), 0)
		FROM sections s WHERE s.conference_id = $1
		ORDER BY s.sort_order, s.id`, conferenceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var s models.SectionFundReport
		if err := rows.Scan(&s.SectionID, &s.SectionTitle, &s.Raised, &s.Spent); err != nil {
			return nil, err
		}
		s.Balance = s.Raised - s.Spent
		report.Sections = append(report.Sections, s)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	eRows, err := db.Pool.Query(ctx, `
		SELECT e.id, e.section_id, s.title, e.amount, e.purpose, e.recipient, e.document_ref,
		       to_char(e.spent_on, 'YYYY-MM-DD'), e.voided_at, e.void_reason
		FROM donation_expenses e JOIN sections s ON s.id = e.section_id
		WHERE s.conference_id = $1 AND ($2 OR e.voided_at IS NULL)
		ORDER BY e.spent_on DESC, e.id DESC`, conferenceID, forAdmin)
	if err != nil {
		return nil, err
	}
	defer eRows.Close()
	for eRows.Next() {
		var e models.DonationExpense
		if err := eRows.Scan(&e.ID, &e.SectionID, &e.SectionTitle, &e.Amount, &e.Purpose, &e.Recipient,
			&e.DocumentRef, &e.SpentOn, &e.VoidedAt, &e.VoidReason); err != nil {
			return nil, err
		}
		if !forAdmin {
			e.DocumentRef = nil
		}
		report.Expenses = append(report.Expenses, e)
	}
	return report, eRows.Err()
}
