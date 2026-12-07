DO $$ DECLARE original text; updated text; BEGIN
 original:=pg_get_functiondef('public.move_financial_money(text,uuid,text,text,uuid,numeric,numeric,numeric,numeric,numeric,date,text,text,text,numeric,text,numeric,numeric,text,uuid)'::regprocedure);
 updated:=replace(original,'transaction_id uuid;','v_tx uuid;');
 updated:=replace(updated,'RETURNING id INTO transaction_id;','RETURNING id INTO v_tx;');
 updated:=replace(updated,'p_stock_price,transaction_id,p_source_kind','p_stock_price,v_tx,p_source_kind');
 updated:=replace(updated,'transaction_id=transaction_id','transaction_id=v_tx');
 IF updated=original THEN RAISE EXCEPTION 'PAYMENT_LINK_NOT_FOUND'; END IF;
 EXECUTE updated; END; $$;