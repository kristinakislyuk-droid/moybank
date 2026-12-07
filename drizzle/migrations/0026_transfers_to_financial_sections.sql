CREATE FUNCTION public.transfer_to_section(p_source_kind text,p_source_id uuid,p_destination_kind text,p_destination_id uuid,p_amount numeric,p_source_rate numeric,p_destination_rate numeric,p_btc_rate numeric,p_date date,p_note text,p_category text,p_person text DEFAULT NULL,p_interest numeric DEFAULT NULL) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE owner_id uuid:=auth.uid(); source_currency text; destination_currency text; balance numeric; credit numeric; btc numeric; title text; debt public.debts;
BEGIN
 IF owner_id IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 IF p_source_kind IS NULL OR p_source_kind NOT IN ('goal','holding') OR p_amount IS NULL OR p_amount<=0 OR p_amount::text IN ('NaN','Infinity','-Infinity') OR p_date IS NULL THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
 IF p_source_kind='goal' THEN SELECT currency,saved_amount INTO source_currency,balance FROM public.savings_goals WHERE id=p_source_id AND user_id=owner_id FOR UPDATE;
 ELSE SELECT currency,amount INTO source_currency,balance FROM public.holdings WHERE id=p_source_id AND user_id=owner_id AND kind='savings' FOR UPDATE; END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'SOURCE_NOT_FOUND'; END IF;
 IF p_amount<>round(p_amount,CASE WHEN source_currency='BTC' THEN 8 ELSE 2 END) OR balance<p_amount THEN RAISE EXCEPTION 'NOT_ENOUGH'; END IF;
 IF p_destination_kind='project' THEN SELECT name INTO title FROM public.projects WHERE id=p_destination_id AND user_id=owner_id FOR UPDATE; destination_currency:=source_currency;
 ELSIF p_destination_kind='investment' THEN SELECT currency,name INTO destination_currency,title FROM public.holdings WHERE id=p_destination_id AND user_id=owner_id AND kind='investment' FOR UPDATE;
 ELSIF p_destination_kind='wish' THEN SELECT currency,w.title INTO destination_currency,title FROM public.wishes w WHERE id=p_destination_id AND user_id=owner_id AND NOT is_done FOR UPDATE;
 ELSIF p_destination_kind='debt' THEN SELECT * INTO debt FROM public.debts WHERE id=p_destination_id AND user_id=owner_id AND direction='i_owe' AND NOT is_settled FOR UPDATE; destination_currency:=debt.currency; title:=debt.person;
 ELSIF p_destination_kind='mining' THEN SELECT name INTO title FROM public.mining WHERE id=p_destination_id AND user_id=owner_id FOR UPDATE; destination_currency:='USD';
 ELSIF p_destination_kind='new-debt' THEN IF p_person IS NULL OR length(trim(p_person)) NOT BETWEEN 1 AND 60 THEN RAISE EXCEPTION 'INVALID_PERSON'; END IF; title:=trim(p_person); destination_currency:=source_currency;
 ELSE RAISE EXCEPTION 'INVALID_DESTINATION'; END IF;
 IF title IS NULL THEN RAISE EXCEPTION 'DESTINATION_NOT_FOUND'; END IF;
 IF p_interest IS NOT NULL AND (p_interest<0 OR p_interest::text IN ('NaN','Infinity','-Infinity')) THEN RAISE EXCEPTION 'INVALID_INTEREST'; END IF;
 IF source_currency=destination_currency THEN credit:=p_amount;
 ELSE IF p_source_rate IS NULL OR p_destination_rate IS NULL OR p_source_rate<=0 OR p_destination_rate<=0 OR p_source_rate::text IN ('NaN','Infinity','-Infinity') OR p_destination_rate::text IN ('NaN','Infinity','-Infinity') OR (source_currency='BYN' AND p_source_rate<>1) OR (destination_currency='BYN' AND p_destination_rate<>1) THEN RAISE EXCEPTION 'INVALID_RATE'; END IF; credit:=round(p_amount*p_source_rate/p_destination_rate,CASE WHEN destination_currency='BTC' THEN 8 ELSE 2 END); END IF;
 IF credit<=0 THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
 IF p_destination_kind='debt' AND (credit<>round(debt.amount*(1+COALESCE(debt.interest_pct,0)/100),CASE WHEN debt.currency='BTC' THEN 8 ELSE 2 END) OR (debt.issued_on IS NOT NULL AND p_date<debt.issued_on)) THEN RAISE EXCEPTION 'FULL_REPAYMENT_REQUIRED'; END IF;
 IF p_source_kind='goal' THEN UPDATE public.savings_goals SET saved_amount=saved_amount-p_amount WHERE id=p_source_id AND user_id=owner_id; ELSE UPDATE public.holdings SET amount=amount-p_amount WHERE id=p_source_id AND user_id=owner_id; END IF;
 IF p_destination_kind='project' THEN INSERT INTO public.project_entries(user_id,project_id,kind,amount,currency,interest_pct,occurred_on,note) VALUES(owner_id,p_destination_id,'investment',credit,destination_currency,p_interest,p_date,COALESCE(NULLIF(trim(p_note),''),'Перевод в проект'));
 ELSIF p_destination_kind='investment' THEN UPDATE public.holdings SET amount=amount+credit,invested=CASE WHEN invested IS NULL THEN NULL ELSE invested+credit END WHERE id=p_destination_id AND user_id=owner_id;
 ELSIF p_destination_kind='wish' THEN INSERT INTO public.transactions(user_id,kind,amount_exact,currency,category,note,occurred_on) VALUES(owner_id,'expense',p_amount,source_currency,COALESCE(NULLIF(p_category,''),'Другое'),COALESCE(NULLIF(trim(p_note),''),'Желание: '||title),p_date); UPDATE public.wishes SET is_done=true WHERE id=p_destination_id AND user_id=owner_id;
 ELSIF p_destination_kind='debt' THEN UPDATE public.debts SET is_settled=true,returned_on=p_date WHERE id=p_destination_id AND user_id=owner_id;
 ELSIF p_destination_kind='new-debt' THEN INSERT INTO public.debts(user_id,direction,person,amount,currency,interest_pct,issued_on,note) VALUES(owner_id,'owed_to_me',title,credit,destination_currency,p_interest,p_date,NULLIF(trim(p_note),''));
 ELSIF p_destination_kind='mining' THEN
 IF p_source_rate IS NULL OR p_btc_rate IS NULL OR p_source_rate<=0 OR p_btc_rate<=0 OR p_source_rate::text IN ('NaN','Infinity','-Infinity') OR p_btc_rate::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_RATE'; END IF;
 btc:=round(p_amount*p_source_rate/p_btc_rate,8); IF btc<=0 THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
 PERFORM public.write_mining_entry(NULL,p_destination_id,false,'buy',btc,NULL,credit,p_date,COALESCE(NULLIF(trim(p_note),''),'Покупка за перевод со счёта'));
 END IF;
END; $$;
REVOKE EXECUTE ON FUNCTION public.transfer_to_section(text,uuid,text,uuid,numeric,numeric,numeric,numeric,date,text,text,text,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.transfer_to_section(text,uuid,text,uuid,numeric,numeric,numeric,numeric,date,text,text,text,numeric) TO authenticated,service_role;