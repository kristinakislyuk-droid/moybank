ALTER TABLE public.mining ADD COLUMN priced_mined_btc numeric NOT NULL DEFAULT 0;
ALTER TABLE public.mining ADD COLUMN mined_value_usd numeric NOT NULL DEFAULT 0;
ALTER TABLE public.mining ADD CONSTRAINT mining_priced_quantity_valid CHECK (priced_mined_btc >= 0 AND priced_mined_btc <= mined_btc AND priced_mined_btc = round(priced_mined_btc,8) AND priced_mined_btc::text NOT IN ('NaN','Infinity','-Infinity'));
ALTER TABLE public.mining ADD CONSTRAINT mining_priced_value_valid CHECK (mined_value_usd >= 0 AND mined_value_usd::text NOT IN ('NaN','Infinity','-Infinity'));
COMMENT ON COLUMN public.mining.mined_value_usd IS 'Sum of priced mined BTC times historical USD/BTC market price, not mining operating costs or equipment investment.';
CREATE FUNCTION public.record_priced_mining(p_id uuid,p_btc numeric,p_price numeric) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 IF p_btc IS NULL OR p_btc<=0 OR p_btc<>round(p_btc,8) OR p_btc::text IN ('NaN','Infinity','-Infinity') OR p_price IS NULL OR p_price<=0 OR p_price<>round(p_price,2) OR p_price::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
 PERFORM 1 FROM public.mining WHERE id=p_id AND user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 UPDATE public.mining SET mined_btc=mined_btc+p_btc,priced_mined_btc=priced_mined_btc+p_btc,mined_value_usd=mined_value_usd+p_btc*p_price WHERE id=p_id AND user_id=auth.uid();
END;
$$;
REVOKE EXECUTE ON FUNCTION public.record_priced_mining(uuid,numeric,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_priced_mining(uuid,numeric,numeric) TO authenticated,service_role;