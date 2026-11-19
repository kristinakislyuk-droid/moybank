CREATE TABLE public.stocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid(),
  ticker TEXT NOT NULL CHECK (ticker ~ '^[A-Z0-9]{1,12}$'),
  name TEXT,
  quantity NUMERIC(20,4) NOT NULL CHECK (quantity > 0),
  avg_price NUMERIC(20,4) CHECK (avg_price IS NULL OR avg_price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stocks TO authenticated;
GRANT ALL ON public.stocks TO service_role;
ALTER TABLE public.stocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own stocks select" ON public.stocks FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own stocks insert" ON public.stocks FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own stocks update" ON public.stocks FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own stocks delete" ON public.stocks FOR DELETE TO authenticated USING (auth.uid() = user_id);