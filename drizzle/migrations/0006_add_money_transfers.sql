CREATE OR REPLACE FUNCTION public.transfer_money(
  p_source_kind text,
  p_source_id uuid,
  p_destination_kind text,
  p_destination_id uuid,
  p_amount numeric,
  p_category text,
  p_note text,
  p_occurred_on date
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_currency text;
  v_balance numeric;
  v_source_name text;
  v_destination_currency text;
  v_destination_name text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount::text = 'NaN' THEN
    RAISE EXCEPTION 'INVALID_AMOUNT';
  END IF;
  IF p_source_kind NOT IN ('goal', 'holding') THEN
    RAISE EXCEPTION 'INVALID_SOURCE';
  END IF;
  IF p_destination_kind NOT IN ('goal', 'holding', 'kid', 'expense') THEN
    RAISE EXCEPTION 'INVALID_DESTINATION';
  END IF;
  IF p_source_kind = p_destination_kind AND p_source_id = p_destination_id THEN
    RAISE EXCEPTION 'SAME_ACCOUNT';
  END IF;

  IF p_source_kind = 'goal' THEN
    SELECT saved_amount, currency, name
      INTO v_balance, v_currency, v_source_name
      FROM public.savings_goals
      WHERE id = p_source_id AND user_id = auth.uid()
      FOR UPDATE;
  ELSE
    SELECT amount, currency, name
      INTO v_balance, v_currency, v_source_name
      FROM public.holdings
      WHERE id = p_source_id AND user_id = auth.uid() AND kind = 'savings'
      FOR UPDATE;
  END IF;
  IF v_source_name IS NULL THEN
    RAISE EXCEPTION 'SOURCE_NOT_FOUND';
  END IF;
  IF v_balance < p_amount THEN
    RAISE EXCEPTION 'NOT_ENOUGH';
  END IF;

  IF p_destination_kind IN ('goal', 'holding') THEN
    IF p_destination_kind = 'goal' THEN
      SELECT currency, name INTO v_destination_currency, v_destination_name
        FROM public.savings_goals
        WHERE id = p_destination_id AND user_id = auth.uid()
        FOR UPDATE;
    ELSE
      SELECT currency, name INTO v_destination_currency, v_destination_name
        FROM public.holdings
        WHERE id = p_destination_id AND user_id = auth.uid() AND kind = 'savings'
        FOR UPDATE;
    END IF;
    IF v_destination_name IS NULL THEN
      RAISE EXCEPTION 'DESTINATION_NOT_FOUND';
    END IF;
    IF v_destination_currency <> v_currency THEN
      RAISE EXCEPTION 'CURRENCY_MISMATCH';
    END IF;
  END IF;

  IF p_source_kind = 'goal' THEN
    UPDATE public.savings_goals
      SET saved_amount = saved_amount - p_amount
      WHERE id = p_source_id AND user_id = auth.uid();
  ELSE
    UPDATE public.holdings
      SET amount = amount - p_amount
      WHERE id = p_source_id AND user_id = auth.uid() AND kind = 'savings';
  END IF;

  IF p_destination_kind = 'goal' THEN
    UPDATE public.savings_goals
      SET saved_amount = saved_amount + p_amount
      WHERE id = p_destination_id AND user_id = auth.uid();
  ELSIF p_destination_kind = 'holding' THEN
    UPDATE public.holdings
      SET amount = amount + p_amount
      WHERE id = p_destination_id AND user_id = auth.uid() AND kind = 'savings';
  ELSIF p_destination_kind = 'kid' THEN
    INSERT INTO public.kid_capital (user_id, amount, currency, note, occurred_on)
      VALUES (auth.uid(), p_amount, v_currency, COALESCE(NULLIF(p_note, ''), 'Перевод: ' || v_source_name), p_occurred_on);
  ELSE
    INSERT INTO public.transactions (user_id, kind, amount_exact, currency, category, note, occurred_on)
      VALUES (auth.uid(), 'expense', p_amount, v_currency, COALESCE(NULLIF(p_category, ''), 'Другое'), COALESCE(NULLIF(p_note, ''), 'Перевод: ' || v_source_name), p_occurred_on);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_money(text, uuid, text, uuid, numeric, text, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transfer_money(text, uuid, text, uuid, numeric, text, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_money(text, uuid, text, uuid, numeric, text, text, date) TO service_role;