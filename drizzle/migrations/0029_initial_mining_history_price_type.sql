DO $$ DECLARE original text; updated text; BEGIN
 original:=pg_get_functiondef('public.seed_initial_mining_history()'::regprocedure);
 updated:=replace(original,',NULL,0,',',NULL::numeric,0,');
 IF updated=original THEN RAISE EXCEPTION 'INITIAL_PRICE_FIELD_NOT_FOUND'; END IF;
 EXECUTE updated; END; $$;