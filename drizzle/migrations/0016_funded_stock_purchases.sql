ALTER TABLE public.stocks ADD COLUMN purchase_transaction_id uuid, ADD COLUMN purchase_source_kind text, ADD COLUMN purchase_source_id uuid, ADD COLUMN purchase_debit numeric, ADD COLUMN purchase_currency text;
CREATE FUNCTION public.purchase_stock(p_ticker text,p_name text,p_quantity numeric,p_price numeric,p_source_kind text,p_source_id uuid,p_debit numeric,p_category text,p_date date,p_planned_id uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_user uuid:=auth.uid(); v_currency text; v_balance numeric; v_plan public.planned_payments; v_tx uuid:=gen_random_uuid(); v_stock uuid:=gen_random_uuid();
BEGIN
IF v_user IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
IF p_ticker IS NULL OR p_ticker !~ '^[A-Z0-9]{1,12}$' OR p_quantity IS NULL OR p_quantity<=0 OR p_price IS NULL OR p_price<=0 OR p_debit IS NULL OR p_debit<=0 OR p_quantity::text IN ('NaN','Infinity','-Infinity') OR p_price::text IN ('NaN','Infinity','-Infinity') OR p_debit::text IN ('NaN','Infinity','-Infinity') OR p_date IS NULL THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
IF p_source_kind='goal' THEN SELECT currency,saved_amount INTO v_currency,v_balance FROM public.savings_goals WHERE id=p_source_id AND user_id=v_user FOR UPDATE;
ELSIF p_source_kind='holding' THEN SELECT currency,amount INTO v_currency,v_balance FROM public.holdings WHERE id=p_source_id AND user_id=v_user AND kind='savings' FOR UPDATE;
ELSE RAISE EXCEPTION 'INVALID_SOURCE'; END IF;
IF v_currency IS NULL THEN RAISE EXCEPTION 'SOURCE_NOT_FOUND'; END IF;
IF p_debit<>round(p_debit,CASE WHEN v_currency='BTC' THEN 8 ELSE 2 END) THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
IF v_balance<p_debit THEN RAISE EXCEPTION 'NOT_ENOUGH'; END IF;
IF p_planned_id IS NOT NULL THEN SELECT * INTO v_plan FROM public.planned_payments WHERE id=p_planned_id AND user_id=v_user FOR UPDATE;
IF NOT FOUND OR v_plan.month<>to_char(p_date,'YYYY-MM') OR v_plan.category<>p_category THEN RAISE EXCEPTION 'INVALID_PLAN'; END IF;
IF v_plan.is_paid THEN RAISE EXCEPTION 'ALREADY_PAID'; END IF;
END IF;
IF p_source_kind='goal' THEN UPDATE public.savings_goals SET saved_amount=saved_amount-p_debit WHERE id=p_source_id AND user_id=v_user;
ELSE UPDATE public.holdings SET amount=amount-p_debit WHERE id=p_source_id AND user_id=v_user AND kind='savings'; END IF;
INSERT INTO public.transactions(id,user_id,kind,amount_exact,currency,category,note,occurred_on) VALUES(v_tx,v_user,'expense',p_debit,v_currency,COALESCE(NULLIF(p_category,''),'Другое'),'Покупка акций '||p_ticker,p_date);
INSERT INTO public.stocks(id,user_id,ticker,name,quantity,avg_price,purchase_transaction_id,purchase_source_kind,purchase_source_id,purchase_debit,purchase_currency) VALUES(v_stock,v_user,p_ticker,p_name,p_quantity,p_price,v_tx,p_source_kind,p_source_id,p_debit,v_currency);
IF p_planned_id IS NOT NULL THEN UPDATE public.planned_payments SET is_paid=true,transaction_id=v_tx,amount=p_debit,currency=v_currency WHERE id=p_planned_id AND user_id=v_user; END IF;
RETURN v_stock;
END; $$;
REVOKE ALL ON FUNCTION public.purchase_stock(text,text,numeric,numeric,text,uuid,numeric,text,date,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.purchase_stock(text,text,numeric,numeric,text,uuid,numeric,text,date,uuid) TO authenticated,service_role;