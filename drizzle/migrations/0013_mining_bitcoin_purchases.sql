ALTER TABLE public.mining ADD COLUMN purchased_btc numeric NOT NULL DEFAULT 0 CHECK(purchased_btc>=0), ADD COLUMN purchased_usd numeric NOT NULL DEFAULT 0 CHECK(purchased_usd>=0);
CREATE FUNCTION public.buy_mining_bitcoin(p_id uuid,p_btc numeric,p_usd numeric) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
IF p_btc IS NULL OR p_usd IS NULL OR p_btc<=0 OR p_usd<=0 OR p_btc::text IN ('NaN','Infinity','-Infinity') OR p_usd::text IN ('NaN','Infinity','-Infinity') OR p_btc<>round(p_btc,8) OR p_usd<>round(p_usd,2) THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
PERFORM 1 FROM public.mining WHERE id=p_id AND user_id=auth.uid() FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
UPDATE public.mining SET purchased_btc=purchased_btc+p_btc,purchased_usd=purchased_usd+p_usd WHERE id=p_id AND user_id=auth.uid();
END; $$;
REVOKE ALL ON FUNCTION public.buy_mining_bitcoin(uuid,numeric,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.buy_mining_bitcoin(uuid,numeric,numeric) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.record_mining(p_id uuid,p_amount numeric,p_kind text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_mined numeric; v_withdrawn numeric; v_returned numeric; v_bought numeric;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
IF p_amount IS NULL OR p_amount<=0 OR p_amount::text IN ('NaN','Infinity','-Infinity') OR p_amount<>round(p_amount,8) THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
SELECT mined_btc,withdrawn_btc,returned_btc,purchased_btc INTO v_mined,v_withdrawn,v_returned,v_bought FROM public.mining WHERE id=p_id AND user_id=auth.uid() FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
IF p_kind='withdraw' THEN
IF p_amount>v_mined+v_bought-v_withdrawn+v_returned THEN RAISE EXCEPTION 'NOT_ENOUGH'; END IF;
UPDATE public.mining SET withdrawn_btc=withdrawn_btc+p_amount WHERE id=p_id AND user_id=auth.uid();
ELSIF p_kind='return' THEN
IF p_amount>v_withdrawn-v_returned THEN RAISE EXCEPTION 'RETURN_EXCEEDS_WITHDRAWN'; END IF;
UPDATE public.mining SET returned_btc=returned_btc+p_amount WHERE id=p_id AND user_id=auth.uid();
ELSIF p_kind='add' THEN UPDATE public.mining SET mined_btc=mined_btc+p_amount WHERE id=p_id AND user_id=auth.uid();
ELSE RAISE EXCEPTION 'INVALID_KIND'; END IF;
END; $$;