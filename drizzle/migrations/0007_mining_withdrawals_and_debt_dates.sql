ALTER TABLE public.mining ADD COLUMN withdrawn_btc numeric NOT NULL DEFAULT 0 CHECK (withdrawn_btc >= 0);
ALTER TABLE public.debts ADD COLUMN issued_on date;
ALTER TABLE public.debts ADD COLUMN returned_on date;
CREATE OR REPLACE FUNCTION public.record_mining(p_id uuid, p_amount numeric, p_kind text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_mined numeric; v_withdrawn numeric;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount::text IN ('NaN', 'Infinity', '-Infinity') OR round(p_amount, 8) <> p_amount THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
  SELECT mined_btc, withdrawn_btc INTO v_mined, v_withdrawn FROM public.mining WHERE id = p_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF p_kind = 'withdraw' THEN
    IF p_amount > v_mined - v_withdrawn THEN RAISE EXCEPTION 'NOT_ENOUGH'; END IF;
    UPDATE public.mining SET withdrawn_btc = withdrawn_btc + p_amount WHERE id = p_id AND user_id = auth.uid();
  ELSIF p_kind = 'add' THEN
    UPDATE public.mining SET mined_btc = mined_btc + p_amount WHERE id = p_id AND user_id = auth.uid();
  ELSE RAISE EXCEPTION 'INVALID_KIND'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.record_mining(uuid, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_mining(uuid, numeric, text) TO authenticated, service_role;