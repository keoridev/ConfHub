-- +goose Up
ALTER TABLE sections
  ADD COLUMN IF NOT EXISTS meeting_url TEXT;

ALTER TABLE talks
  ADD COLUMN IF NOT EXISTS format VARCHAR(16) NOT NULL DEFAULT 'offline' CHECK (format IN ('offline', 'online')),
  ADD COLUMN IF NOT EXISTS meeting_url TEXT;

CREATE INDEX IF NOT EXISTS idx_talks_format ON talks (format);

-- +goose Down
DROP INDEX IF EXISTS idx_talks_format;
ALTER TABLE talks
  DROP COLUMN IF EXISTS meeting_url,
  DROP COLUMN IF EXISTS format;
ALTER TABLE sections
  DROP COLUMN IF EXISTS meeting_url;

