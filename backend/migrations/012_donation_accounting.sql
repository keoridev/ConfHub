-- +goose Up
-- What exactly the donor agreed to, and whether the money was ever confirmed.
ALTER TABLE donations
  ADD COLUMN IF NOT EXISTS terms_version VARCHAR(40),
  ADD COLUMN IF NOT EXISTS offer_accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS data_consent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS publish_consent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS first_confirmed_at TIMESTAMPTZ;

UPDATE donations
SET first_confirmed_at = COALESCE(confirmed_at, created_at)
WHERE status = 'confirmed' AND first_confirmed_at IS NULL;

-- Deleting a section must not wipe the money records that belong to it.
ALTER TABLE donations DROP CONSTRAINT IF EXISTS donations_section_id_fkey;
ALTER TABLE donations
  ADD CONSTRAINT donations_section_id_fkey
  FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE RESTRICT;

-- Append-only journal. donation_id has no foreign key on purpose:
-- the entry about a deleted request outlives the request.
CREATE TABLE IF NOT EXISTS donation_events (
  id BIGSERIAL PRIMARY KEY,
  conference_id BIGINT,
  donation_id BIGINT,
  actor_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  actor_login VARCHAR(200) NOT NULL,
  action VARCHAR(40) NOT NULL,
  reason TEXT,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_donation_events_conference ON donation_events (conference_id, id DESC);

CREATE TABLE IF NOT EXISTS donation_expenses (
  id BIGSERIAL PRIMARY KEY,
  section_id BIGINT NOT NULL REFERENCES sections(id) ON DELETE RESTRICT,
  amount INTEGER NOT NULL CHECK (amount > 0),
  purpose VARCHAR(300) NOT NULL,
  recipient VARCHAR(200),
  document_ref VARCHAR(120),
  spent_on DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  voided_at TIMESTAMPTZ,
  void_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_donation_expenses_section ON donation_expenses (section_id);

-- +goose Down
DROP TABLE IF EXISTS donation_expenses;
DROP TABLE IF EXISTS donation_events;
ALTER TABLE donations DROP CONSTRAINT IF EXISTS donations_section_id_fkey;
ALTER TABLE donations
  ADD CONSTRAINT donations_section_id_fkey
  FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE CASCADE;
ALTER TABLE donations
  DROP COLUMN IF EXISTS first_confirmed_at,
  DROP COLUMN IF EXISTS publish_consent_at,
  DROP COLUMN IF EXISTS data_consent_at,
  DROP COLUMN IF EXISTS offer_accepted_at,
  DROP COLUMN IF EXISTS terms_version;
