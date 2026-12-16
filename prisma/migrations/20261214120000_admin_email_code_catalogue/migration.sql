-- SIGN-IN: a 6-digit code sent by email replaces the authenticator app and
-- its recovery codes. The code is kept only as an HMAC (lib/server/admin/
-- crypto.ts loginCodeHash).
ALTER TYPE "admin_event_kind" ADD VALUE 'code_sent';

ALTER TABLE "admins"
  DROP COLUMN "totp_secret",
  DROP COLUMN "totp_last_step",
  ADD COLUMN "login_code_hash" TEXT,
  ADD COLUMN "login_code_expires_at" TIMESTAMPTZ(3),
  ADD COLUMN "login_code_sent_at" TIMESTAMPTZ(3);

DROP TABLE "admin_recovery_codes";

-- CATALOGUE EDITS made in the admin panel. The shop's own values stay in the
-- code (lib/content.ts, lib/products.json); a row here replaces one field of
-- one line, option or item, and deleting the row brings the code's value
-- back. lib/server/catalogue.ts reads this table; nothing else does.
CREATE TYPE "catalogue_scope" AS ENUM ('line', 'option', 'item', 'added');

CREATE TABLE "catalogue_edits" (
    "scope" "catalogue_scope" NOT NULL,
    -- line: "magnets"; option: "scarves/Bandana"; item and added: "magnets/12"
    "key" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    -- JSON null is a value too: a price of null is "Price in Arpine's reply"
    "value" JSONB NOT NULL,
    "changed_by" TEXT NOT NULL,
    "changed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catalogue_edits_pkey" PRIMARY KEY ("scope", "key", "field"),
    CONSTRAINT "catalogue_edits_key_check" CHECK (length("key") BETWEEN 1 AND 80),
    CONSTRAINT "catalogue_edits_field_check" CHECK ("field" ~ '^[a-z][a-zA-Z]{0,30}$'),
    CONSTRAINT "catalogue_edits_value_size_check" CHECK (length("value"::text) <= 2000)
);
