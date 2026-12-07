ALTER TABLE public.passkey_challenges ADD COLUMN request_key text;
CREATE INDEX passkey_challenges_request_key ON public.passkey_challenges(request_key, expires_at);