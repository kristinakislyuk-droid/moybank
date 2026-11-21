ALTER TABLE public.savings_goals ADD COLUMN kind text NOT NULL DEFAULT 'goal';
ALTER TABLE public.wishes ADD COLUMN image_path text;
ALTER TABLE public.debts ADD COLUMN interest_pct numeric;

CREATE TABLE public.mining (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  invested_usd numeric NOT NULL DEFAULT 0,
  mined_btc numeric NOT NULL DEFAULT 0,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mining TO authenticated;
GRANT ALL ON public.mining TO service_role;
ALTER TABLE public.mining ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own mining select" ON public.mining FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own mining insert" ON public.mining FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own mining update" ON public.mining FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own mining delete" ON public.mining FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  kind text NOT NULL DEFAULT 'expense',
  name text NOT NULL,
  icon text NOT NULL DEFAULT 'tag',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own categories select" ON public.categories FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own categories insert" ON public.categories FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own categories update" ON public.categories FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own categories delete" ON public.categories FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.planned_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  month text NOT NULL,
  title text NOT NULL,
  amount numeric NOT NULL,
  currency text NOT NULL DEFAULT 'BYN',
  category text NOT NULL DEFAULT 'Другое',
  is_paid boolean NOT NULL DEFAULT false,
  transaction_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.planned_payments TO authenticated;
GRANT ALL ON public.planned_payments TO service_role;
ALTER TABLE public.planned_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own planned select" ON public.planned_payments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own planned insert" ON public.planned_payments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own planned update" ON public.planned_payments FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own planned delete" ON public.planned_payments FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.recurring_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  kind text NOT NULL DEFAULT 'income',
  name text NOT NULL,
  person text,
  amount numeric NOT NULL,
  currency text NOT NULL DEFAULT 'BYN',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recurring_items TO authenticated;
GRANT ALL ON public.recurring_items TO service_role;
ALTER TABLE public.recurring_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own recurring select" ON public.recurring_items FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own recurring insert" ON public.recurring_items FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own recurring update" ON public.recurring_items FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own recurring delete" ON public.recurring_items FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.recurring_marks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  item_id uuid NOT NULL REFERENCES public.recurring_items(id) ON DELETE CASCADE,
  month text NOT NULL,
  status text NOT NULL,
  amount numeric NOT NULL,
  currency text NOT NULL DEFAULT 'BYN',
  transaction_id uuid,
  debt_id uuid,
  kid_entry_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_id, month)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recurring_marks TO authenticated;
GRANT ALL ON public.recurring_marks TO service_role;
ALTER TABLE public.recurring_marks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own marks select" ON public.recurring_marks FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own marks insert" ON public.recurring_marks FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own marks update" ON public.recurring_marks FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own marks delete" ON public.recurring_marks FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.kid_capital (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  occurred_on date NOT NULL DEFAULT CURRENT_DATE,
  amount numeric NOT NULL,
  currency text NOT NULL DEFAULT 'BYN',
  note text,
  usd_amount numeric,
  converted_on date,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.kid_capital TO authenticated;
GRANT ALL ON public.kid_capital TO service_role;
ALTER TABLE public.kid_capital ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own kid select" ON public.kid_capital FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own kid insert" ON public.kid_capital FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own kid update" ON public.kid_capital FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own kid delete" ON public.kid_capital FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Own wish photos select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'wish-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Own wish photos insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'wish-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Own wish photos update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'wish-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Own wish photos delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'wish-photos' AND (storage.foldername(name))[1] = auth.uid()::text);