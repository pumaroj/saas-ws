-- Evolution / unofficial provider credential fields (ADR-005)

ALTER TABLE "channel_credentials"
  ADD COLUMN IF NOT EXISTS "provider_base_url" text,
  ADD COLUMN IF NOT EXISTS "provider_instance" text,
  ADD COLUMN IF NOT EXISTS "webhook_secret" text;

COMMENT ON COLUMN "channel_credentials"."access_token_ciphertext" IS
  'Provider API key / access token (store encrypted when ENCRYPTION_KEY is set)';
COMMENT ON COLUMN "channel_credentials"."provider_base_url" IS
  'BYO Evolution (or bridge) base URL, e.g. https://evo.example.com';
COMMENT ON COLUMN "channel_credentials"."provider_instance" IS
  'Evolution instance name';
