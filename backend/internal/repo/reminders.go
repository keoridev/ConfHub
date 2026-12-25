package repo

import (
	"context"
	"time"

	"confapp/internal/models"
)

// UpdateConferencePage saves the page and keeps the title and dates used by the mobile app in step.
func (db *DB) UpdateConferencePage(ctx context.Context, id int64, p *models.ConferencePage) (bool, error) {
	start, end := p.Period()
	tag, err := db.Pool.Exec(ctx,
		`UPDATE conferences SET page=$2, title=$3, starts_at=$4, ends_at=$5 WHERE id=$1`,
		id, p, p.Name, start, end)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

// PushKeys returns the stored key pair, saving the offered one when there is none yet.
func (db *DB) PushKeys(ctx context.Context, newPublic, newPrivate string) (public, private string, err error) {
	if _, err = db.Pool.Exec(ctx,
		`INSERT INTO push_keys (public_key, private_key) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING`,
		newPublic, newPrivate); err != nil {
		return "", "", err
	}
	err = db.Pool.QueryRow(ctx, `SELECT public_key, private_key FROM push_keys`).Scan(&public, &private)
	return public, private, err
}

// SaveReminder adds or changes a reminder; it reports false when this browser already has too many.
func (db *DB) SaveReminder(ctx context.Context, talkID int64, sub models.PushSubscription, lead int) (bool, error) {
	tag, err := db.Pool.Exec(ctx,
		`INSERT INTO talk_reminders (talk_id, endpoint, p256dh, auth, lead_minutes)
		 SELECT $1, $2, $3, $4, $5
		 WHERE (SELECT count(*) FROM talk_reminders WHERE endpoint = $2 AND talk_id <> $1) < 200
		 ON CONFLICT (talk_id, endpoint)
		 DO UPDATE SET p256dh = $3, auth = $4, lead_minutes = $5, sent_for = NULL`,
		talkID, sub.Endpoint, sub.Keys.P256dh, sub.Keys.Auth, lead)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

func (db *DB) DeleteReminder(ctx context.Context, talkID int64, endpoint string) error {
	_, err := db.Pool.Exec(ctx, `DELETE FROM talk_reminders WHERE talk_id=$1 AND endpoint=$2`, talkID, endpoint)
	return err
}

func (db *DB) ListReminders(ctx context.Context, endpoint string) ([]models.TalkReminder, error) {
	rows, err := db.Pool.Query(ctx,
		`SELECT talk_id, lead_minutes FROM talk_reminders WHERE endpoint=$1 ORDER BY talk_id`, endpoint)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	list := []models.TalkReminder{}
	for rows.Next() {
		var r models.TalkReminder
		if err := rows.Scan(&r.TalkID, &r.LeadMinutes); err != nil {
			return nil, err
		}
		list = append(list, r)
	}
	return list, rows.Err()
}

// ClaimDueReminders marks the reminders whose time has come as sent and returns them.
func (db *DB) ClaimDueReminders(ctx context.Context) ([]models.DueReminder, error) {
	rows, err := db.Pool.Query(ctx,
		`UPDATE talk_reminders r SET sent_for = t.start_time
		 FROM talks t LEFT JOIN rooms rm ON rm.id = t.room_id
		 WHERE t.id = r.talk_id AND t.status = 'approved'
		   AND t.start_time > now()
		   AND t.start_time <= now() + make_interval(mins => r.lead_minutes)
		   AND r.sent_for IS DISTINCT FROM t.start_time
		 RETURNING r.id, t.id, t.title, t.speaker_name, COALESCE(rm.name, ''), t.start_time,
		           r.endpoint, r.p256dh, r.auth`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []models.DueReminder
	for rows.Next() {
		var r models.DueReminder
		if err := rows.Scan(&r.ID, &r.TalkID, &r.Title, &r.SpeakerName, &r.RoomName, &r.StartTime,
			&r.Subscription.Endpoint, &r.Subscription.Keys.P256dh, &r.Subscription.Keys.Auth); err != nil {
			return nil, err
		}
		list = append(list, r)
	}
	return list, rows.Err()
}

// ReleaseReminder lets a reminder that could not be delivered be tried again.
func (db *DB) ReleaseReminder(ctx context.Context, id int64, startTime time.Time) error {
	_, err := db.Pool.Exec(ctx, `UPDATE talk_reminders SET sent_for = NULL WHERE id=$1 AND sent_for=$2`, id, startTime)
	return err
}

// ForgetPushEndpoint removes everything of a browser that no longer accepts notifications.
func (db *DB) ForgetPushEndpoint(ctx context.Context, endpoint string) error {
	_, err := db.Pool.Exec(ctx, `DELETE FROM talk_reminders WHERE endpoint=$1`, endpoint)
	return err
}
