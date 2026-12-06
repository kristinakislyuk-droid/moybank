CREATE TABLE public.projects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL DEFAULT auth.uid(),name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 80),note text,created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.projects TO authenticated;
GRANT ALL ON public.projects TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own projects" ON public.projects FOR ALL TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
CREATE TABLE public.project_entries(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL DEFAULT auth.uid(),project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,kind text NOT NULL CHECK(kind IN ('investment','income')),amount numeric NOT NULL CHECK(amount>0 AND amount::text NOT IN ('NaN','Infinity','-Infinity')),currency text NOT NULL DEFAULT 'BYN' CHECK(currency IN ('BYN','RUB','USD','EUR','BTC')),occurred_on date NOT NULL DEFAULT CURRENT_DATE,note text,created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.project_entries TO authenticated;
GRANT ALL ON public.project_entries TO service_role;
ALTER TABLE public.project_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own project entries" ON public.project_entries FOR ALL TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid() AND EXISTS(SELECT 1 FROM public.projects p WHERE p.id=project_id AND p.user_id=auth.uid()));
ALTER TABLE public.recycle_bin DROP CONSTRAINT recycle_bin_table_name_check;
ALTER TABLE public.recycle_bin ADD CONSTRAINT recycle_bin_table_name_check CHECK(table_name IN ('transactions','categories','planned_payments','recurring_items','recurring_marks','savings_goals','holdings','wishes','debts','stocks','mining','kid_capital','projects','project_entries'));
CREATE TRIGGER archive_deleted_record AFTER DELETE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.archive_deleted_record();
CREATE TRIGGER archive_deleted_record AFTER DELETE ON public.project_entries FOR EACH ROW EXECUTE FUNCTION public.archive_deleted_record();
CREATE OR REPLACE FUNCTION public.restore_deleted_snapshot(p_id uuid,p_depth integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v public.recycle_bin; dep record; dep_id uuid; parent_id uuid; owner_id uuid; columns_sql text; balance numeric; child_id uuid;
BEGIN
IF auth.uid() IS NULL OR p_depth>10 THEN RAISE EXCEPTION 'RESTORE_NOT_ALLOWED'; END IF;
SELECT * INTO v FROM public.recycle_bin WHERE id=p_id AND user_id=auth.uid() FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'TRASH_NOT_FOUND'; END IF;
IF v.table_name NOT IN ('transactions','categories','planned_payments','recurring_items','recurring_marks','savings_goals','holdings','wishes','debts','stocks','mining','kid_capital','projects','project_entries') OR (v.snapshot->>'user_id')::uuid<>auth.uid() OR (v.snapshot->>'id')::uuid<>v.record_id THEN RAISE EXCEPTION 'RESTORE_NOT_ALLOWED'; END IF;
EXECUTE format('SELECT user_id FROM public.%I WHERE id=$1',v.table_name) INTO owner_id USING v.record_id;
IF owner_id IS NOT NULL THEN RAISE EXCEPTION 'RECORD_ALREADY_EXISTS'; END IF;
FOR dep IN SELECT * FROM (VALUES ('item_id','recurring_items'),('transaction_id','transactions'),('debt_id','debts'),('kid_entry_id','kid_capital'),('project_id','projects')) AS d(field_name,target_table) LOOP
IF ((v.table_name='recurring_marks' AND dep.field_name IN ('item_id','transaction_id','debt_id','kid_entry_id')) OR (v.table_name='planned_payments' AND dep.field_name='transaction_id') OR (v.table_name='project_entries' AND dep.field_name='project_id')) AND NULLIF(v.snapshot->>dep.field_name,'') IS NOT NULL THEN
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
IF p_depth=0 AND v.table_name IN ('recurring_items','projects') THEN
FOR child_id IN SELECT id FROM public.recycle_bin WHERE user_id=auth.uid() AND ((v.table_name='recurring_items' AND table_name='recurring_marks' AND snapshot->>'item_id'=v.record_id::text) OR (v.table_name='projects' AND table_name='project_entries' AND snapshot->>'project_id'=v.record_id::text)) ORDER BY deleted_at LOOP PERFORM public.restore_deleted_snapshot(child_id,p_depth+1); END LOOP;
END IF;
END; $$;