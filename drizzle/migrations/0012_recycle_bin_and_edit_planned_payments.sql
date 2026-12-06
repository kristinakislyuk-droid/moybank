CREATE TABLE public.recycle_bin (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, table_name text NOT NULL CHECK(table_name IN ('transactions','categories','planned_payments','recurring_items','recurring_marks','savings_goals','holdings','wishes','debts','stocks','mining','kid_capital')), record_id uuid NOT NULL, snapshot jsonb NOT NULL, deleted_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.recycle_bin TO authenticated;
GRANT ALL ON public.recycle_bin TO service_role;
ALTER TABLE public.recycle_bin ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads deleted records" ON public.recycle_bin FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE FUNCTION public.archive_deleted_record() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF auth.uid() IS NOT NULL AND OLD.user_id=auth.uid() THEN INSERT INTO public.recycle_bin(user_id,table_name,record_id,snapshot) VALUES(OLD.user_id,TG_TABLE_NAME,OLD.id,to_jsonb(OLD)); END IF;
RETURN OLD; END; $$;
REVOKE ALL ON FUNCTION public.archive_deleted_record() FROM PUBLIC,anon,authenticated;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['transactions','categories','planned_payments','recurring_items','recurring_marks','savings_goals','holdings','wishes','debts','stocks','mining','kid_capital'] LOOP EXECUTE format('CREATE TRIGGER archive_deleted_record AFTER DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.archive_deleted_record()',t); END LOOP; END; $$;
CREATE FUNCTION public.restore_deleted_snapshot(p_id uuid,p_depth integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v public.recycle_bin; dep record; dep_id uuid; parent_id uuid; owner_id uuid; columns_sql text; balance numeric; child_id uuid;
BEGIN
IF auth.uid() IS NULL OR p_depth>10 THEN RAISE EXCEPTION 'RESTORE_NOT_ALLOWED'; END IF;
SELECT * INTO v FROM public.recycle_bin WHERE id=p_id AND user_id=auth.uid() FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'TRASH_NOT_FOUND'; END IF;
IF v.table_name NOT IN ('transactions','categories','planned_payments','recurring_items','recurring_marks','savings_goals','holdings','wishes','debts','stocks','mining','kid_capital') OR (v.snapshot->>'user_id')::uuid<>auth.uid() OR (v.snapshot->>'id')::uuid<>v.record_id THEN RAISE EXCEPTION 'RESTORE_NOT_ALLOWED'; END IF;
EXECUTE format('SELECT user_id FROM public.%I WHERE id=$1',v.table_name) INTO owner_id USING v.record_id;
IF owner_id IS NOT NULL THEN RAISE EXCEPTION 'RECORD_ALREADY_EXISTS'; END IF;
FOR dep IN SELECT * FROM (VALUES ('item_id','recurring_items'),('transaction_id','transactions'),('debt_id','debts'),('kid_entry_id','kid_capital')) AS d(field_name,target_table) LOOP
IF (v.table_name='recurring_marks' OR (v.table_name='planned_payments' AND dep.field_name='transaction_id')) AND NULLIF(v.snapshot->>dep.field_name,'') IS NOT NULL THEN
parent_id:=(v.snapshot->>dep.field_name)::uuid; owner_id:=NULL;
EXECUTE format('SELECT user_id FROM public.%I WHERE id=$1',dep.target_table) INTO owner_id USING parent_id;
IF owner_id IS NULL THEN
SELECT id INTO dep_id FROM public.recycle_bin WHERE user_id=auth.uid() AND table_name=dep.target_table AND record_id=parent_id ORDER BY deleted_at DESC LIMIT 1;
IF dep_id IS NULL THEN RAISE EXCEPTION 'RELATED_RECORD_MISSING'; END IF;
PERFORM public.restore_deleted_snapshot(dep_id,p_depth+1);
ELSIF owner_id<>auth.uid() THEN RAISE EXCEPTION 'RESTORE_NOT_ALLOWED'; END IF;
END IF; END LOOP;
IF v.table_name='kid_capital' AND (v.snapshot->>'amount')::numeric<0 AND v.snapshot->>'usd_amount' IS NULL THEN
SELECT COALESCE(sum(CASE WHEN usd_amount IS NOT NULL AND v.snapshot->>'currency'='USD' THEN usd_amount WHEN usd_amount IS NULL AND currency=v.snapshot->>'currency' THEN amount ELSE 0 END),0) INTO balance FROM public.kid_capital WHERE user_id=auth.uid();
IF balance < -(v.snapshot->>'amount')::numeric THEN RAISE EXCEPTION 'NOT_ENOUGH'; END IF;
END IF;
SELECT string_agg(quote_ident(a.attname),',' ORDER BY a.attnum) INTO columns_sql FROM pg_attribute a WHERE a.attrelid=format('public.%I',v.table_name)::regclass AND a.attnum>0 AND NOT a.attisdropped AND a.attgenerated='' AND a.attidentity='' AND v.snapshot ? a.attname AND NOT (v.table_name='transactions' AND a.attname='amount');
EXECUTE format('INSERT INTO public.%I (%s) SELECT %s FROM jsonb_populate_record(NULL::public.%I,$1)',v.table_name,columns_sql,columns_sql,v.table_name) USING v.snapshot;
DELETE FROM public.recycle_bin WHERE id=v.id AND user_id=auth.uid();
IF v.table_name='recurring_items' THEN
FOR child_id IN SELECT id FROM public.recycle_bin WHERE user_id=auth.uid() AND table_name='recurring_marks' AND snapshot->>'item_id'=v.record_id::text ORDER BY deleted_at LOOP PERFORM public.restore_deleted_snapshot(child_id,p_depth+1); END LOOP;
END IF;
END; $$;
REVOKE ALL ON FUNCTION public.restore_deleted_snapshot(uuid,integer) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.restore_deleted_record(p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
PERFORM public.restore_deleted_snapshot(p_id,0);
END; $$;
REVOKE ALL ON FUNCTION public.restore_deleted_record(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.restore_deleted_record(uuid) TO authenticated,service_role;
CREATE FUNCTION public.edit_planned_payment(p_id uuid,p_amount numeric,p_currency text,p_title text,p_category text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE v public.planned_payments; BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
IF p_amount IS NULL OR p_amount<=0 OR p_amount::text IN ('NaN','Infinity','-Infinity') OR p_currency IS NULL OR p_currency NOT IN ('BYN','RUB','USD','EUR','BTC') OR p_amount<>round(p_amount,CASE WHEN p_currency='BTC' THEN 8 ELSE 2 END) OR p_title IS NULL OR length(trim(p_title))=0 THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
SELECT * INTO v FROM public.planned_payments WHERE id=p_id AND user_id=auth.uid() FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
IF v.is_paid AND v.transaction_id IS NOT NULL THEN
UPDATE public.transactions SET amount_exact=p_amount,currency=p_currency,category=p_category,note=trim(p_title) WHERE id=v.transaction_id AND user_id=auth.uid();
IF NOT FOUND THEN RAISE EXCEPTION 'RELATED_RECORD_MISSING'; END IF;
END IF;
UPDATE public.planned_payments SET amount=p_amount,currency=p_currency,title=trim(p_title),category=p_category WHERE id=p_id AND user_id=auth.uid();
END; $$;
REVOKE ALL ON FUNCTION public.edit_planned_payment(uuid,numeric,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edit_planned_payment(uuid,numeric,text,text,text) TO authenticated,service_role;