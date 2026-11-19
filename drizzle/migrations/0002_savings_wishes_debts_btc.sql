-- Bitcoin support for transactions: allow BTC and keep 8 decimal places.
ALTER TABLE public.transactions DROP CONSTRAINT transactions_currency_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_currency_check
  CHECK (currency IN ('BYN', 'RUB', 'USD', 'EUR', 'BTC'));

ALTER TABLE public.transactions ADD COLUMN amount_exact NUMERIC(20,8);
UPDATE public.transactions SET amount_exact = amount WHERE amount_exact IS NULL;
ALTER TABLE public.transactions ALTER COLUMN amount SET DEFAULT 0.01;
COMMENT ON COLUMN public.transactions.amount IS 'DEPRECATED: replaced by amount_exact (8 decimals for BTC); kept in sync by trigger';

CREATE OR REPLACE FUNCTION public.sync_transaction_amount()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.amount_exact IS NULL THEN
    NEW.amount_exact := NEW.amount;
  END IF;
  IF NEW.amount_exact <= 0 THEN
    RAISE EXCEPTION 'amount must be positive';
  END IF;
  NEW.amount := GREATEST(round(NEW.amount_exact, 2), 0.01);
  RETURN NEW;
END $$;

CREATE TRIGGER transactions_sync_amount
  BEFORE INSERT OR UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.sync_transaction_amount();

-- Piggy banks (savings goals)
CREATE TABLE public.savings_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid(),
  name TEXT NOT NULL,
  target_amount NUMERIC(20,8) NOT NULL CHECK (target_amount > 0),
  saved_amount NUMERIC(20,8) NOT NULL DEFAULT 0 CHECK (saved_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'BYN' CHECK (currency IN ('BYN', 'RUB', 'USD', 'EUR', 'BTC')),
  deadline DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.savings_goals TO authenticated;
GRANT ALL ON public.savings_goals TO service_role;
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own goals select" ON public.savings_goals FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own goals insert" ON public.savings_goals FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own goals update" ON public.savings_goals FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own goals delete" ON public.savings_goals FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Savings and investments
CREATE TABLE public.holdings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid(),
  kind TEXT NOT NULL CHECK (kind IN ('savings', 'investment')),
  name TEXT NOT NULL,
  amount NUMERIC(20,8) NOT NULL CHECK (amount >= 0),
  invested NUMERIC(20,8) CHECK (invested IS NULL OR invested >= 0),
  currency TEXT NOT NULL DEFAULT 'BYN' CHECK (currency IN ('BYN', 'RUB', 'USD', 'EUR', 'BTC')),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.holdings TO authenticated;
GRANT ALL ON public.holdings TO service_role;
ALTER TABLE public.holdings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own holdings select" ON public.holdings FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own holdings insert" ON public.holdings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own holdings update" ON public.holdings FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own holdings delete" ON public.holdings FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Wishlist
CREATE TABLE public.wishes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid(),
  title TEXT NOT NULL,
  price NUMERIC(20,8) CHECK (price IS NULL OR price >= 0),
  currency TEXT NOT NULL DEFAULT 'BYN' CHECK (currency IN ('BYN', 'RUB', 'USD', 'EUR', 'BTC')),
  priority SMALLINT NOT NULL DEFAULT 2 CHECK (priority BETWEEN 1 AND 3),
  link TEXT,
  note TEXT,
  is_done BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wishes TO authenticated;
GRANT ALL ON public.wishes TO service_role;
ALTER TABLE public.wishes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own wishes select" ON public.wishes FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own wishes insert" ON public.wishes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own wishes update" ON public.wishes FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own wishes delete" ON public.wishes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Debts: what I owe and what others owe me
CREATE TABLE public.debts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid(),
  direction TEXT NOT NULL CHECK (direction IN ('i_owe', 'owed_to_me')),
  person TEXT NOT NULL,
  amount NUMERIC(20,8) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'BYN' CHECK (currency IN ('BYN', 'RUB', 'USD', 'EUR', 'BTC')),
  due_date DATE,
  note TEXT,
  is_settled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.debts TO authenticated;
GRANT ALL ON public.debts TO service_role;
ALTER TABLE public.debts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own debts select" ON public.debts FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own debts insert" ON public.debts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own debts update" ON public.debts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own debts delete" ON public.debts FOR DELETE TO authenticated USING (auth.uid() = user_id);