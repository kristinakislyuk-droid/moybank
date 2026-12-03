ALTER TABLE public.kid_capital ADD COLUMN category text;
CREATE OR REPLACE FUNCTION public.save_kid_expense(p_id uuid, p_amount numeric, p_currency text, p_category text, p_note text, p_date date)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_balance numeric; v_old numeric := 0;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
 IF p_amount IS NULL OR p_amount <= 0 OR p_amount::text IN ('NaN','Infinity','-Infinity') OR p_currency NOT IN ('BYN','RUB','USD','EUR','BTC') THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
 IF p_id IS NOT NULL THEN
  SELECT amount INTO v_old FROM public.kid_capital WHERE id=p_id AND user_id=auth.uid() AND amount < 0;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 END IF;
 SELECT COALESCE(sum(CASE WHEN usd_amount IS NOT NULL AND p_currency='USD' THEN usd_amount WHEN usd_amount IS NULL AND currency=p_currency THEN amount ELSE 0 END),0) INTO v_balance
 FROM public.kid_capital WHERE user_id=auth.uid() AND (p_id IS NULL OR id<>p_id);
 IF v_balance < p_amount THEN RAISE EXCEPTION 'NOT_ENOUGH'; END IF;
 IF p_id IS NULL THEN
  INSERT INTO public.kid_capital(user_id, amount, currency, category, note, occurred_on) VALUES(auth.uid(), -p_amount, p_currency, p_category, p_note, p_date);
 ELSE
  UPDATE public.kid_capital SET amount=-p_amount, currency=p_currency, category=p_category, note=p_note, occurred_on=p_date WHERE id=p_id AND user_id=auth.uid() AND amount<0;
 END IF;
END; $$;
REVOKE ALL ON FUNCTION public.save_kid_expense(uuid,numeric,text,text,text,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_kid_expense(uuid,numeric,text,text,text,date) TO authenticated, service_role;