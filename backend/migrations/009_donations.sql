-- +goose Up
ALTER TABLE conferences
  ADD COLUMN IF NOT EXISTS donation_settings JSONB;

ALTER TABLE sections
  ADD COLUMN IF NOT EXISTS donation_goal INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS donations (
  id BIGSERIAL PRIMARY KEY,
  section_id BIGINT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  donor_name VARCHAR(200) NOT NULL,
  donor_role VARCHAR(160),
  donor_org VARCHAR(200),
  donor_logo_stored VARCHAR(255),
  donor_contact VARCHAR(200),
  amount INTEGER NOT NULL CHECK (amount > 0),
  currency VARCHAR(10) NOT NULL DEFAULT 'KGS',
  payment_method VARCHAR(50) NOT NULL DEFAULT 'elqr',
  payment_reference VARCHAR(120),
  message TEXT,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ
);

ALTER TABLE donations ADD COLUMN IF NOT EXISTS donor_role VARCHAR(160);
ALTER TABLE donations ADD COLUMN IF NOT EXISTS donor_logo_stored VARCHAR(255);

CREATE INDEX IF NOT EXISTS idx_donations_section_status ON donations (section_id, status);
CREATE INDEX IF NOT EXISTS idx_donations_created_at ON donations (created_at DESC);

-- +goose Down
DROP TABLE IF EXISTS donations;
ALTER TABLE sections DROP COLUMN IF EXISTS donation_goal;
ALTER TABLE conferences DROP COLUMN IF EXISTS donation_settings;
