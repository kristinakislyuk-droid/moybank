CREATE TABLE public.passkey_credentials (
 id text PRIMARY KEY,
 user_id uuid NOT NULL,
 public_key text NOT NULL,
 counter bigint NOT NULL DEFAULT 0,
 transports text[] NOT NULL DEFAULT '{}',
 rp_id text NOT NULL,
 name text NOT NULL DEFAULT 'Ключ доступа',
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, DELETE ON public.passkey_credentials TO authenticated;
GRANT ALL ON public.passkey_credentials TO service_role;
ALTER TABLE public.passkey_credentials ENABLE ROW LEVEL SECURITY;
CREATE POLICY passkeys_read_own ON public.passkey_credentials FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY passkeys_delete_own ON public.passkey_credentials FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE TABLE public.passkey_challenges (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid,
 challenge text NOT NULL,
 origin text NOT NULL,
 rp_id text NOT NULL,
 kind text NOT NULL CHECK (kind IN ('registration', 'authentication')),
 expires_at timestamptz NOT NULL DEFAULT (now() + interval '5 minutes')
);
GRANT ALL ON public.passkey_challenges TO service_role;
ALTER TABLE public.passkey_challenges ENABLE ROW LEVEL SECURITY;
CREATE INDEX passkey_challenges_expiry ON public.passkey_challenges(expires_at);
CREATE INDEX passkey_credentials_owner ON public.passkey_credentials(user_id);