-- Unique Chess.com accounts, counted without storing usernames.
-- Applied directly to the Cloud database (Nov 28, 2026). Safe to re-run.
-- A username is turned into a keyed fingerprint (HMAC-SHA256) inside the database.
-- The key is random, lives only in a private table, and is never sent anywhere, so the
-- fingerprints can't be reversed even though Grove's code is public.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private.fingerprint_key (id int PRIMARY KEY DEFAULT 1 CHECK (id = 1), key bytea NOT NULL);
INSERT INTO private.fingerprint_key (key) VALUES (extensions.gen_random_bytes(32)) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS private.accounts (
  fingerprint text PRIMARY KEY,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  imports int NOT NULL DEFAULT 1
);

-- The only way in: record one import. Returns nothing, reads nothing back.
CREATE OR REPLACE FUNCTION public.record_account(username text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE fp text;
BEGIN
  IF username IS NULL OR length(username) < 3 OR length(username) > 25 OR username !~ '^[A-Za-z0-9_-]+$' THEN RETURN; END IF;
  SELECT encode(extensions.hmac(lower(username)::bytea, k.key, 'sha256'), 'hex') INTO fp FROM private.fingerprint_key k WHERE k.id = 1;
  INSERT INTO private.accounts AS a (fingerprint) VALUES (fp)
  ON CONFLICT (fingerprint) DO UPDATE SET last_seen = now(), imports = a.imports + 1;
END $$;
REVOKE ALL ON FUNCTION public.record_account(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_account(text) TO anon, authenticated;
