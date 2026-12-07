CREATE TABLE public.china_settings (
 user_id uuid PRIMARY KEY DEFAULT auth.uid(),
 china_rate numeric NOT NULL DEFAULT 0 CHECK (china_rate >= 0),
 china_currency text NOT NULL DEFAULT 'USD' CHECK (china_currency IN ('BYN','RUB','USD','EUR','BTC','CNY')),
 belarus_rate numeric NOT NULL DEFAULT 0 CHECK (belarus_rate >= 0),
 belarus_currency text NOT NULL DEFAULT 'RUB' CHECK (belarus_currency IN ('BYN','RUB','USD','EUR','BTC','CNY'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.china_settings TO authenticated;
GRANT ALL ON public.china_settings TO service_role;
ALTER TABLE public.china_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY china_settings_owner ON public.china_settings FOR ALL TO authenticated USING (user_id=auth.uid()) WITH CHECK (user_id=auth.uid());
CREATE TABLE public.china_purchases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 200),
 occurred_on date NOT NULL DEFAULT CURRENT_DATE,
 quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
 weight_kg numeric NOT NULL DEFAULT 0 CHECK (weight_kg >= 0),
 purchase_amount numeric NOT NULL CHECK (purchase_amount > 0),
 purchase_currency text NOT NULL DEFAULT 'CNY' CHECK (purchase_currency IN ('BYN','RUB','USD','EUR','BTC','CNY')),
 china_rate numeric NOT NULL DEFAULT 0 CHECK (china_rate >= 0),
 china_currency text NOT NULL DEFAULT 'USD' CHECK (china_currency IN ('BYN','RUB','USD','EUR','BTC','CNY')),
 belarus_rate numeric NOT NULL DEFAULT 0 CHECK (belarus_rate >= 0),
 belarus_currency text NOT NULL DEFAULT 'RUB' CHECK (belarus_currency IN ('BYN','RUB','USD','EUR','BTC','CNY')),
 belarus_unit_price numeric CHECK (belarus_unit_price >= 0),
 comparison_currency text NOT NULL DEFAULT 'BYN' CHECK (comparison_currency IN ('BYN','RUB','USD','EUR','BTC','CNY')),
 product_url text CHECK (length(product_url) <= 2048),
 comparison_url text CHECK (length(comparison_url) <= 2048),
 note text CHECK (length(note) <= 1000),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.china_purchases TO authenticated;
GRANT ALL ON public.china_purchases TO service_role;
ALTER TABLE public.china_purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY china_purchases_owner ON public.china_purchases FOR ALL TO authenticated USING (user_id=auth.uid()) WITH CHECK (user_id=auth.uid());
CREATE INDEX china_purchases_owner_date ON public.china_purchases(user_id, occurred_on DESC);
COMMENT ON TABLE public.china_purchases IS 'Separate purchase comparison ledger; purchase_amount and weight_kg apply to the full quantity, belarus_unit_price applies to one unit. No automatic household debit.';