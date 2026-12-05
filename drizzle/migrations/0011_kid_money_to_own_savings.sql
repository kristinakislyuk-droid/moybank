ALTER TABLE public.kid_capital ADD COLUMN transfer_holding_id uuid REFERENCES public.holdings(id);
CREATE FUNCTION public.guard_kid_transfer_entry() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ BEGIN
IF OLD.transfer_holding_id IS NOT NULL OR (TG_OP='UPDATE' AND NEW.transfer_holding_id IS NOT NULL) THEN RAISE EXCEPTION 'TRANSFER_ENTRY_READ_ONLY'; END IF;
IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW; END; $$;
CREATE TRIGGER guard_kid_transfer_entry BEFORE UPDATE OR DELETE ON public.kid_capital FOR EACH ROW EXECUTE FUNCTION public.guard_kid_transfer_entry();
CREATE FUNCTION public.transfer_kid_to_holding(p_holding_id uuid,p_amount numeric,p_currency text,p_date date,p_note text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_user uuid:=auth.uid(); v_balance numeric; v_currency text; v_name text;
BEGIN
IF v_user IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text,0));
IF p_amount IS NULL OR p_amount<=0 OR p_amount::text IN ('NaN','Infinity','-Infinity') OR p_currency IS NULL OR p_currency NOT IN ('BYN','RUB','USD','EUR','BTC') OR p_amount<>round(p_amount,CASE WHEN p_currency='BTC' THEN 8 ELSE 2 END) OR p_date IS NULL THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
SELECT currency,name INTO v_currency,v_name FROM public.holdings WHERE id=p_holding_id AND user_id=v_user AND kind='savings' FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'DESTINATION_NOT_FOUND'; END IF;
IF v_currency<>p_currency THEN RAISE EXCEPTION 'CURRENCY_MISMATCH'; END IF;
SELECT COALESCE(sum(CASE WHEN usd_amount IS NOT NULL AND p_currency='USD' THEN usd_amount WHEN usd_amount IS NULL AND currency=p_currency THEN amount ELSE 0 END),0) INTO v_balance FROM public.kid_capital WHERE user_id=v_user;
IF v_balance<p_amount THEN RAISE EXCEPTION 'NOT_ENOUGH'; END IF;
INSERT INTO public.kid_capital(user_id,amount,currency,occurred_on,note,transfer_holding_id) VALUES(v_user,-p_amount,p_currency,p_date,'Перевод на мой счёт: '||v_name||COALESCE(' · '||NULLIF(trim(p_note),''),''),p_holding_id);
UPDATE public.holdings SET amount=amount+p_amount WHERE id=p_holding_id AND user_id=v_user AND kind='savings';
END; $$;
REVOKE ALL ON FUNCTION public.transfer_kid_to_holding(uuid,numeric,text,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.transfer_kid_to_holding(uuid,numeric,text,date,text) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.guard_kid_transfer_entry() FROM PUBLIC,anon;