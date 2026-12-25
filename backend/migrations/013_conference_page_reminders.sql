-- +goose Up
-- Everything the site says about a conference: names, dates, stages, colours, block order.
ALTER TABLE conferences ADD COLUMN IF NOT EXISTS page JSONB;

-- One key pair signs all browser notifications; the server creates it on first use.
CREATE TABLE IF NOT EXISTS push_keys (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  public_key TEXT NOT NULL,
  private_key TEXT NOT NULL
);

-- sent_for keeps the start time already announced, so a rescheduled talk is announced again.
CREATE TABLE IF NOT EXISTS talk_reminders (
  id BIGSERIAL PRIMARY KEY,
  talk_id BIGINT NOT NULL REFERENCES talks(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  lead_minutes INT NOT NULL CHECK (lead_minutes BETWEEN 1 AND 10080),
  sent_for TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (talk_id, endpoint)
);
CREATE INDEX IF NOT EXISTS idx_talk_reminders_endpoint ON talk_reminders (endpoint);

-- +goose Down
DROP TABLE IF EXISTS talk_reminders;
DROP TABLE IF EXISTS push_keys;
ALTER TABLE conferences DROP COLUMN IF EXISTS page;
