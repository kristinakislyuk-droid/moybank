DO $$ DECLARE original text; updated text; BEGIN
 original:=pg_get_functiondef('public.write_mining_entry(uuid,uuid,boolean,text,numeric,numeric,numeric,date,text)'::regprocedure);
 updated:=replace(original,'p_id uuid, p_mining_id uuid, p_delete boolean, p_kind text, p_btc numeric, p_price numeric, p_usd numeric, p_date date, p_note text','p_id uuid DEFAULT NULL, p_mining_id uuid DEFAULT NULL, p_delete boolean DEFAULT false, p_kind text DEFAULT NULL, p_btc numeric DEFAULT NULL, p_price numeric DEFAULT NULL, p_usd numeric DEFAULT NULL, p_date date DEFAULT NULL, p_note text DEFAULT NULL');
 IF updated=original THEN RAISE EXCEPTION 'MINING_SIGNATURE_NOT_FOUND'; END IF;
 EXECUTE updated; END; $$;