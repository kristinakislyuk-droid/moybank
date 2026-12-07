ALTER TABLE public.project_entries ADD COLUMN interest_pct numeric;
ALTER TABLE public.project_entries ADD CONSTRAINT project_entries_interest_valid CHECK (interest_pct IS NULL OR (kind = 'investment' AND interest_pct >= 0 AND interest_pct::text NOT IN ('NaN', 'Infinity', '-Infinity')));
COMMENT ON COLUMN public.project_entries.interest_pct IS 'Recorded investment percentage only; not accrued or received income.';

CREATE FUNCTION public.transfer_converted_money(p_source_kind text, p_source_id uuid, p_destination_kind text, p_destination_id uuid, p_amount numeric, p_source_rate numeric, p_destination_rate numeric)
RETURNS numeric LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_user uuid := auth.uid(); v_currency text; v_destination_currency text; v_balance numeric; v_credit numeric;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 IF p_source_kind IS NULL OR p_source_kind NOT IN ('goal','holding') OR p_destination_kind IS NULL OR p_destination_kind NOT IN ('goal','holding') THEN RAISE EXCEPTION 'INVALID_ACCOUNT'; END IF;
 IF p_source_id = p_destination_id AND p_source_kind = p_destination_kind THEN RAISE EXCEPTION 'SAME_ACCOUNT'; END IF;
 IF p_amount IS NULL OR p_amount <= 0 OR p_amount::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
 IF p_source_rate IS NULL OR p_destination_rate IS NULL OR p_source_rate <= 0 OR p_destination_rate <= 0 OR p_source_rate::text IN ('NaN','Infinity','-Infinity') OR p_destination_rate::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_RATE'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text,0));
 IF p_source_kind = 'goal' THEN
  SELECT currency,saved_amount INTO v_currency,v_balance FROM public.savings_goals WHERE id=p_source_id AND user_id=v_user FOR UPDATE;
 ELSE
  SELECT currency,amount INTO v_currency,v_balance FROM public.holdings WHERE id=p_source_id AND user_id=v_user AND kind='savings' FOR UPDATE;
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'SOURCE_NOT_FOUND'; END IF;
 IF p_amount <> round(p_amount,CASE WHEN v_currency='BTC' THEN 8 ELSE 2 END) THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
 IF v_balance < p_amount THEN RAISE EXCEPTION 'NOT_ENOUGH'; END IF;
 IF p_destination_kind = 'goal' THEN
  SELECT currency INTO v_destination_currency FROM public.savings_goals WHERE id=p_destination_id AND user_id=v_user FOR UPDATE;
 ELSE
  SELECT currency INTO v_destination_currency FROM public.holdings WHERE id=p_destination_id AND user_id=v_user AND kind='savings' FOR UPDATE;
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'DESTINATION_NOT_FOUND'; END IF;
 IF (v_currency='BYN' AND p_source_rate<>1) OR (v_destination_currency='BYN' AND p_destination_rate<>1) THEN RAISE EXCEPTION 'INVALID_RATE'; END IF;
 v_credit := CASE WHEN v_currency=v_destination_currency THEN p_amount ELSE round(p_amount*p_source_rate/p_destination_rate,CASE WHEN v_destination_currency='BTC' THEN 8 ELSE 2 END) END;
 IF v_credit <= 0 THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
 IF p_source_kind='goal' THEN UPDATE public.savings_goals SET saved_amount=saved_amount-p_amount WHERE id=p_source_id AND user_id=v_user;
 ELSE UPDATE public.holdings SET amount=amount-p_amount WHERE id=p_source_id AND user_id=v_user AND kind='savings'; END IF;
 IF p_destination_kind='goal' THEN UPDATE public.savings_goals SET saved_amount=saved_amount+v_credit WHERE id=p_destination_id AND user_id=v_user;
 ELSE UPDATE public.holdings SET amount=amount+v_credit WHERE id=p_destination_id AND user_id=v_user AND kind='savings'; END IF;
 RETURN v_credit;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.transfer_converted_money(text,uuid,text,uuid,numeric,numeric,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transfer_converted_money(text,uuid,text,uuid,numeric,numeric,numeric) TO authenticated,service_role;