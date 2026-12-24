package repo

import (
	"context"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"

	"confapp/internal/models"
)

// ── Donations ────────────────────────────────

func donationLogoURL(id int64, stored *string) *string {
	if stored == nil || *stored == "" {
		return nil
	}
	u := fmt.Sprintf("/api/donations/%d/logo", id)
	return &u
}

func (db *DB) CreateDonation(ctx context.Context, d *models.Donation) error {
	err := db.Pool.QueryRow(ctx,
		`INSERT INTO donations (section_id, donor_name, donor_role, donor_org, donor_logo_stored, donor_contact, amount, currency, payment_method, payment_reference, message, is_anonymous, status, track_token,
		                        terms_version, offer_accepted_at, data_consent_at, publish_consent_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
		 RETURNING id, created_at`,
		d.SectionID, d.DonorName, d.DonorRole, d.DonorOrg, d.DonorLogoStored, d.DonorContact,
		d.Amount, d.Currency, d.PaymentMethod, d.PaymentReference, d.Message, d.IsAnonymous, d.Status, d.TrackToken,
		d.TermsVersion, d.OfferAcceptedAt, d.DataConsentAt, d.PublishConsentAt,
	).Scan(&d.ID, &d.CreatedAt)
	if err != nil {
		return err
	}
	d.DonorLogoURL = donationLogoURL(d.ID, d.DonorLogoStored)
	return nil
}

func (db *DB) GetDonationLogo(ctx context.Context, id int64) (stored string, status string, isAnonymous bool, found bool, err error) {
	var storedPtr *string
	err = db.Pool.QueryRow(ctx,
		`SELECT donor_logo_stored, status, is_anonymous FROM donations WHERE id = $1`, id,
	).Scan(&storedPtr, &status, &isAnonymous)
	if err == pgx.ErrNoRows {
		return "", "", false, false, nil
	}
	if err != nil {
		return "", "", false, false, err
	}
	if storedPtr != nil {
		stored = *storedPtr
	}
	return stored, status, isAnonymous, true, nil
}

func (db *DB) GetTrackedDonation(ctx context.Context, token string) (*models.TrackedDonation, error) {
	var d models.TrackedDonation
	err := db.Pool.QueryRow(ctx, `
		SELECT d.id, d.section_id, s.title, d.amount, d.payment_method, d.payment_reference,
		       d.status, d.created_at, d.reported_at
		FROM donations d
		JOIN sections s ON s.id = d.section_id
		WHERE d.track_token = $1`, token,
	).Scan(&d.ID, &d.SectionID, &d.SectionTitle, &d.Amount, &d.PaymentMethod, &d.PaymentReference,
		&d.Status, &d.CreatedAt, &d.ReportedAt)
	if err == pgx.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &d, nil
}

func (db *DB) ReportDonationPaid(ctx context.Context, token, method, reference string) (bool, error) {
	tag, err := db.Pool.Exec(ctx, `
		UPDATE donations
		SET payment_method = $2,
		    payment_reference = COALESCE(NULLIF($3, ''), payment_reference),
		    reported_at = COALESCE(reported_at, NOW())
		WHERE track_token = $1 AND status = 'pending'`,
		token, method, reference)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

func (db *DB) GetDonationSummary(ctx context.Context, conferenceID int64) (*models.DonationSummary, error) {
	summary := &models.DonationSummary{
		Sections:        []models.SectionDonationStats{},
		RecentDonations: []models.PublicDonation{},
	}

	settings, err := db.GetDonationSettings(ctx, conferenceID)
	if err != nil {
		return nil, err
	}
	summary.Settings = settings.Public()

	// Aggregate stats per section
	rows, err := db.Pool.Query(ctx, `
		SELECT
			s.id,
			s.title,
			s.supervisor,
			COALESCE(s.donation_goal, 0),
			COALESCE(SUM(CASE WHEN d.status = 'confirmed' THEN d.amount ELSE 0 END), 0) AS raised_amount,
			COUNT(CASE WHEN d.status = 'confirmed' THEN 1 END) AS confirmed_count,
			COALESCE(SUM(CASE WHEN d.status = 'pending' THEN d.amount ELSE 0 END), 0) AS pending_amount,
			COUNT(CASE WHEN d.status = 'pending' THEN 1 END) AS pending_count
		FROM sections s
		LEFT JOIN donations d ON d.section_id = s.id
		WHERE s.conference_id = $1
		GROUP BY s.id, s.title, s.supervisor, s.donation_goal, s.sort_order
		ORDER BY s.sort_order, s.id
	`, conferenceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var st models.SectionDonationStats
		if err := rows.Scan(
			&st.SectionID,
			&st.SectionTitle,
			&st.Supervisor,
			&st.GoalAmount,
			&st.RaisedAmount,
			&st.ConfirmedCount,
			&st.PendingAmount,
			&st.PendingCount,
		); err != nil {
			return nil, err
		}
		summary.TotalRaised += st.RaisedAmount
		summary.TotalConfirmed += st.ConfirmedCount
		summary.Sections = append(summary.Sections, st)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	// Recent confirmed donations (sanitized)
	dRows, err := db.Pool.Query(ctx, `
		SELECT d.id, d.section_id, s.title, d.donor_name, d.donor_role, d.donor_org, d.donor_logo_stored, d.amount, d.currency, d.message, d.is_anonymous, d.created_at
		FROM donations d
		JOIN sections s ON s.id = d.section_id
		WHERE s.conference_id = $1 AND d.status = 'confirmed'
		ORDER BY COALESCE(d.confirmed_at, d.created_at) DESC
		LIMIT 50
	`, conferenceID)
	if err != nil {
		return nil, err
	}
	defer dRows.Close()

	for dRows.Next() {
		var pd models.PublicDonation
		var logoStored *string
		if err := dRows.Scan(
			&pd.ID,
			&pd.SectionID,
			&pd.SectionTitle,
			&pd.DonorName,
			&pd.DonorRole,
			&pd.DonorOrg,
			&logoStored,
			&pd.Amount,
			&pd.Currency,
			&pd.Message,
			&pd.IsAnonymous,
			&pd.CreatedAt,
		); err != nil {
			return nil, err
		}
		if pd.IsAnonymous {
			pd.DonorName = "Анонимный спонсор"
			pd.DonorRole = nil
			pd.DonorOrg = nil
			pd.Message = nil
			pd.DonorLogoURL = nil
		} else {
			pd.DonorLogoURL = donationLogoURL(pd.ID, logoStored)
		}
		summary.RecentDonations = append(summary.RecentDonations, pd)
	}
	if err := dRows.Err(); err != nil {
		return nil, err
	}

	return summary, nil
}

// ListAdminDonations returns donations for admins; limit 0 means all of them.
func (db *DB) ListAdminDonations(ctx context.Context, conferenceID int64, statusFilter string, sectionID int64, limit int) ([]models.Donation, error) {
	where := []string{"s.conference_id = $1"}
	args := []interface{}{conferenceID}
	argIdx := 2

	if statusFilter != "" {
		where = append(where, fmt.Sprintf("d.status = $%d", argIdx))
		args = append(args, statusFilter)
		argIdx++
	}
	if sectionID > 0 {
		where = append(where, fmt.Sprintf("d.section_id = $%d", argIdx))
		args = append(args, sectionID)
		argIdx++
	}

	query := fmt.Sprintf(`
		SELECT d.id, d.section_id, s.title, d.donor_name, d.donor_role, d.donor_org, d.donor_logo_stored, d.donor_contact,
		       d.amount, d.currency, d.payment_method, d.payment_reference, d.message,
		       d.is_anonymous, d.status, d.created_at, d.confirmed_at, d.reported_at,
		       d.terms_version, d.offer_accepted_at, d.data_consent_at, d.publish_consent_at, d.first_confirmed_at
		FROM donations d
		JOIN sections s ON s.id = d.section_id
		WHERE %s
		ORDER BY
			CASE WHEN d.status = 'pending' THEN 0 ELSE 1 END,
			CASE WHEN d.reported_at IS NOT NULL THEN 0 ELSE 1 END,
			d.created_at DESC
		LIMIT NULLIF($%d, 0)
	`, strings.Join(where, " AND "), argIdx)
	args = append(args, limit)

	rows, err := db.Pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []models.Donation{}
	for rows.Next() {
		var d models.Donation
		if err := rows.Scan(
			&d.ID, &d.SectionID, &d.SectionTitle, &d.DonorName, &d.DonorRole, &d.DonorOrg, &d.DonorLogoStored, &d.DonorContact,
			&d.Amount, &d.Currency, &d.PaymentMethod, &d.PaymentReference, &d.Message,
			&d.IsAnonymous, &d.Status, &d.CreatedAt, &d.ConfirmedAt, &d.ReportedAt,
			&d.TermsVersion, &d.OfferAcceptedAt, &d.DataConsentAt, &d.PublishConsentAt, &d.FirstConfirmedAt,
		); err != nil {
			return nil, err
		}
		d.DonorLogoURL = donationLogoURL(d.ID, d.DonorLogoStored)
		list = append(list, d)
	}
	return list, rows.Err()
}

func (db *DB) UpdateSectionDonationGoal(ctx context.Context, sectionID int64, goal int) (bool, error) {
	tag, err := db.Pool.Exec(ctx,
		`UPDATE sections SET donation_goal = $2 WHERE id = $1`,
		sectionID, goal)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}
