CREATE FUNCTION public.write_mining_entry(p_id uuid,p_mining_id uuid,p_delete boolean,p_kind text,p_btc numeric,p_price numeric,p_usd numeric,p_date date,p_note text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE owner_id uuid:=auth.uid(); result_id uuid; amount_usd numeric:=0; quote numeric;
BEGIN
 IF owner_id IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 PERFORM 1 FROM public.mining WHERE id=p_mining_id AND user_id=owner_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 IF p_id IS NOT NULL THEN PERFORM 1 FROM public.mining_entries WHERE id=p_id AND mining_id=p_mining_id AND user_id=owner_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF; END IF;
 IF p_delete IS TRUE THEN IF p_id IS NULL THEN RAISE EXCEPTION 'NOT_FOUND'; END IF; DELETE FROM public.mining_entries WHERE id=p_id AND user_id=owner_id; RETURN p_id; END IF;
 IF p_kind IS NULL OR p_kind NOT IN ('add','buy','withdraw','return') OR p_btc IS NULL OR p_btc<=0 OR p_btc<>round(p_btc,8) OR p_btc::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
 IF p_kind='add' AND p_price IS NOT NULL THEN IF p_price<=0 OR p_price::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_PRICE'; END IF; quote:=p_price; amount_usd:=p_btc*p_price; END IF;
 IF p_kind='buy' THEN IF p_usd IS NULL OR p_usd<=0 OR p_usd<>round(p_usd,2) OR p_usd::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF; amount_usd:=p_usd; quote:=p_usd/p_btc; END IF;
 IF p_id IS NULL THEN INSERT INTO public.mining_entries(user_id,mining_id,kind,btc,price_usd,usd_amount,occurred_on,note) VALUES(owner_id,p_mining_id,p_kind,p_btc,quote,amount_usd,p_date,NULLIF(trim(p_note),'')) RETURNING id INTO result_id;
 ELSE UPDATE public.mining_entries SET kind=p_kind,btc=p_btc,price_usd=quote,usd_amount=amount_usd,occurred_on=p_date,note=NULLIF(trim(p_note),'') WHERE id=p_id AND user_id=owner_id RETURNING id INTO result_id; END IF;
 RETURN result_id;
END; $$;
REVOKE EXECUTE ON FUNCTION public.write_mining_entry(uuid,uuid,boolean,text,numeric,numeric,numeric,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.write_mining_entry(uuid,uuid,boolean,text,numeric,numeric,numeric,date,text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.record_mining(p_id uuid,p_amount numeric,p_kind text) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF p_kind IS NULL OR p_kind NOT IN ('add','withdraw','return') THEN RAISE EXCEPTION 'INVALID_KIND'; END IF; PERFORM public.write_mining_entry(NULL,p_id,false,p_kind,p_amount,NULL,NULL,CURRENT_DATE,NULL); END; $$;
CREATE OR REPLACE FUNCTION public.buy_mining_bitcoin(p_id uuid,p_btc numeric,p_usd numeric) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$ BEGIN PERFORM public.write_mining_entry(NULL,p_id,false,'buy',p_btc,NULL,p_usd,CURRENT_DATE,NULL); END; $$;
CREATE OR REPLACE FUNCTION public.record_priced_mining(p_id uuid,p_btc numeric,p_price numeric) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF p_price IS NULL OR p_price<=0 OR p_price<>round(p_price,2) THEN RAISE EXCEPTION 'INVALID_PRICE'; END IF; PERFORM public.write_mining_entry(NULL,p_id,false,'add',p_btc,p_price,NULL,CURRENT_DATE,NULL); END; $$;
ALTER TABLE public.recycle_bin DROP CONSTRAINT recycle_bin_table_name_check;
ALTER TABLE public.recycle_bin ADD CONSTRAINT recycle_bin_table_name_check CHECK(table_name IN ('transactions','categories','planned_payments','recurring_items','recurring_marks','savings_goals','holdings','wishes','debts','stocks','mining','mining_entries','kid_capital','projects','project_entries','stock_dividends'));
CREATE TRIGGER archive_deleted_record AFTER DELETE ON public.mining_entries FOR EACH ROW EXECUTE FUNCTION public.archive_deleted_record();
CREATE FUNCTION public.seed_initial_mining_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.recycle_bin WHERE table_name='mining' AND record_id=NEW.id AND user_id=NEW.user_id) THEN RETURN NEW; END IF;
 INSERT INTO public.mining_entries(user_id,mining_id,kind,btc,price_usd,usd_amount,note)
 SELECT NEW.user_id,NEW.id,'add',NEW.mined_btc,NULL,0,'Начальная добыча · дата неизвестна' WHERE NEW.mined_btc>0
 UNION ALL SELECT NEW.user_id,NEW.id,'withdraw',NEW.withdrawn_btc,NULL,0,'Начальные снятия · дата неизвестна' WHERE NEW.withdrawn_btc>0;
 RETURN NEW; END; $$;
CREATE TRIGGER seed_initial_mining_history AFTER INSERT ON public.mining FOR EACH ROW EXECUTE FUNCTION public.seed_initial_mining_history();
CREATE FUNCTION public.guard_mining_history_totals() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF pg_trigger_depth()<=1 AND (NEW.mined_btc,NEW.withdrawn_btc,NEW.returned_btc,NEW.purchased_btc,NEW.purchased_usd,NEW.priced_mined_btc,NEW.mined_value_usd) IS DISTINCT FROM (OLD.mined_btc,OLD.withdrawn_btc,OLD.returned_btc,OLD.purchased_btc,OLD.purchased_usd,OLD.priced_mined_btc,OLD.mined_value_usd) THEN RAISE EXCEPTION 'USE_MINING_HISTORY'; END IF; RETURN NEW; END; $$;
CREATE TRIGGER guard_mining_history_totals BEFORE UPDATE ON public.mining FOR EACH ROW EXECUTE FUNCTION public.guard_mining_history_totals();
DO $$ DECLARE original text; updated text; BEGIN
 original:=pg_get_functiondef('public.restore_deleted_snapshot(uuid,integer)'::regprocedure);
 updated:=replace(original,'''stock_dividends'')','''stock_dividends'',''mining_entries'')');
 updated:=replace(updated,'(''project_id'',''projects'')','(''project_id'',''projects''),(''mining_id'',''mining'')');
 updated:=replace(updated,'OR (v.table_name=''project_entries'' AND dep.field_name=''project_id''))','OR (v.table_name=''project_entries'' AND dep.field_name=''project_id'') OR (v.table_name=''mining_entries'' AND dep.field_name=''mining_id''))');
 updated:=replace(updated,'v.table_name IN (''recurring_items'',''projects'')','v.table_name IN (''recurring_items'',''projects'',''mining'')');
 updated:=replace(updated,'snapshot->>''project_id''=v.record_id::text))','snapshot->>''project_id''=v.record_id::text) OR (v.table_name=''mining'' AND table_name=''mining_entries'' AND snapshot->>''mining_id''=v.record_id::text))');
 updated:=replace(updated,'ORDER BY deleted_at LOOP','ORDER BY CASE WHEN table_name=''mining_entries'' THEN CASE snapshot->>''kind'' WHEN ''add'' THEN 0 WHEN ''buy'' THEN 1 WHEN ''withdraw'' THEN 2 ELSE 3 END ELSE 0 END,deleted_at LOOP');
 IF updated=original OR position('''mining_entries''' in updated)=0 OR position('''mining_id''' in updated)=0 THEN RAISE EXCEPTION 'RESTORE_EXTENSION_FAILED'; END IF;
 EXECUTE updated; END; $$;