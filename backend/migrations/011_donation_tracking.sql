-- +goose Up
-- track_token lets a donor reopen their own contribution without an account;
-- reported_at is set when the donor says the money has been sent.
ALTER TABLE donations
  ADD COLUMN IF NOT EXISTS track_token VARCHAR(64),
  ADD COLUMN IF NOT EXISTS reported_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_donations_track_token ON donations (track_token);

-- +goose Down
DROP INDEX IF EXISTS idx_donations_track_token;
ALTER TABLE donations
  DROP COLUMN IF EXISTS reported_at,
  DROP COLUMN IF EXISTS track_token;
