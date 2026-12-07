CREATE TABLE public.stock_dividends (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 ticker text NOT NULL CHECK (ticker ~ '^[A-Z0-9]{1,12}$'),
 stock_name text,
 paid_on date NOT NULL,
 quantity numeric NOT NULL CHECK (quantity > 0 AND quantity::text NOT IN ('NaN','Infinity','-Infinity')),
 per_share numeric NOT NULL CHECK (per_share > 0 AND per_share::text NOT IN ('NaN','Infinity','-Infinity')),
 amount numeric NOT NULL CHECK (amount > 0 AND amount = round(amount,2) AND amount::text NOT IN ('NaN','Infinity','-Infinity')),
 note text,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.stock_dividends TO authenticated;
GRANT ALL ON public.stock_dividends TO service_role;
ALTER TABLE public.stock_dividends ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manages dividend history" ON public.stock_dividends TO authenticated USING (user_id=auth.uid()) WITH CHECK (user_id=auth.uid());
CREATE INDEX stock_dividends_owner_date ON public.stock_dividends(user_id,paid_on DESC);
COMMENT ON TABLE public.stock_dividends IS 'Actual dividend receipts with historical share quantity; separate from market valuation and household transactions.';
CREATE TRIGGER archive_deleted_record AFTER DELETE ON public.stock_dividends FOR EACH ROW EXECUTE FUNCTION public.archive_deleted_record();
DO $$
DECLARE original text; updated text;
BEGIN
 original := pg_get_functiondef('public.restore_deleted_snapshot(uuid,integer)'::regprocedure);
 updated := replace(original, '''kid_capital'',''projects'',''project_entries'')', '''kid_capital'',''projects'',''project_entries'',''stock_dividends'')');
 IF updated = original THEN RAISE EXCEPTION 'RESTORE_ALLOWLIST_NOT_FOUND'; END IF;
 EXECUTE updated;
END;
$$;