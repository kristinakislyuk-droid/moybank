ALTER TABLE public.holdings ADD COLUMN interest_pct numeric CHECK (interest_pct >= 0), ADD COLUMN payout_amount numeric CHECK (payout_amount >= 0), ADD COLUMN yield_period text NOT NULL DEFAULT 'once' CHECK (yield_period IN ('once','month','year')), ADD COLUMN yield_periods numeric NOT NULL DEFAULT 1 CHECK (yield_periods >= 0), ADD COLUMN received_income numeric NOT NULL DEFAULT 0 CHECK (received_income >= 0);
ALTER TABLE public.mining ADD COLUMN returned_btc numeric NOT NULL DEFAULT 0 CHECK (returned_btc >= 0 AND returned_btc <= withdrawn_btc);
CREATE OR REPLACE FUNCTION public.record_mining(p_id uuid, p_amount numeric, p_kind text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_mined numeric; v_withdrawn numeric; v_returned numeric;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
IF p_amount IS NULL OR p_amount <= 0 OR p_amount::text IN ('NaN','Infinity','-Infinity') OR round(p_amount,8) <> p_amount THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
SELECT mined_btc,withdrawn_btc,returned_btc INTO v_mined,v_withdrawn,v_returned FROM public.mining WHERE id=p_id AND user_id=auth.uid() FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
IF p_kind='withdraw' THEN
IF p_amount > v_mined-v_withdrawn+v_returned THEN RAISE EXCEPTION 'NOT_ENOUGH'; END IF;
UPDATE public.mining SET withdrawn_btc=withdrawn_btc+p_amount WHERE id=p_id AND user_id=auth.uid();
ELSIF p_kind='return' THEN
IF p_amount > v_withdrawn-v_returned THEN RAISE EXCEPTION 'RETURN_EXCEEDS_WITHDRAWN'; END IF;
UPDATE public.mining SET returned_btc=returned_btc+p_amount WHERE id=p_id AND user_id=auth.uid();
ELSIF p_kind='add' THEN
UPDATE public.mining SET mined_btc=mined_btc+p_amount WHERE id=p_id AND user_id=auth.uid();
ELSE RAISE EXCEPTION 'INVALID_KIND'; END IF;
END; $$;
REVOKE ALL ON FUNCTION public.record_mining(uuid,numeric,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_mining(uuid,numeric,text) TO authenticated,service_role;