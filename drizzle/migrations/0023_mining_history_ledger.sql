CREATE TABLE public.mining_entries (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL DEFAULT auth.uid(),mining_id uuid NOT NULL REFERENCES public.mining(id) ON DELETE CASCADE,kind text NOT NULL CHECK(kind IN ('add','buy','withdraw','return')),btc numeric NOT NULL CHECK(btc>0 AND btc=round(btc,8) AND btc::text NOT IN ('NaN','Infinity','-Infinity')),price_usd numeric CHECK(price_usd IS NULL OR (price_usd>0 AND price_usd::text NOT IN ('NaN','Infinity','-Infinity'))),usd_amount numeric NOT NULL DEFAULT 0 CHECK(usd_amount>=0 AND usd_amount::text NOT IN ('NaN','Infinity','-Infinity')),occurred_on date,note text,created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.mining_entries TO authenticated;
GRANT ALL ON public.mining_entries TO service_role;
ALTER TABLE public.mining_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads mining history" ON public.mining_entries FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE INDEX mining_entries_owner_parent_date ON public.mining_entries(user_id,mining_id,occurred_on DESC);
INSERT INTO public.mining_entries(user_id,mining_id,kind,btc,price_usd,usd_amount,note)
SELECT user_id,id,'add',priced_mined_btc,mined_value_usd/priced_mined_btc,mined_value_usd,'До ведения истории · добыча с указанной ценой' FROM public.mining WHERE priced_mined_btc>0
UNION ALL SELECT user_id,id,'add',mined_btc-priced_mined_btc,NULL,0,'До ведения истории · добыча без цены' FROM public.mining WHERE mined_btc>priced_mined_btc
UNION ALL SELECT user_id,id,'buy',purchased_btc,CASE WHEN purchased_usd>0 THEN purchased_usd/purchased_btc ELSE NULL END,purchased_usd,'До ведения истории · покупки' FROM public.mining WHERE purchased_btc>0
UNION ALL SELECT user_id,id,'withdraw',withdrawn_btc,NULL,0,'До ведения истории · снятия' FROM public.mining WHERE withdrawn_btc>0
UNION ALL SELECT user_id,id,'return',returned_btc,NULL,0,'До ведения истории · возвраты' FROM public.mining WHERE returned_btc>0;
CREATE FUNCTION public.recalculate_mining_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE parent uuid; owner_id uuid; entry_owner uuid; v_mined numeric; v_bought numeric; v_withdrawn numeric; v_returned numeric; v_cost numeric; v_priced numeric; v_value numeric;
BEGIN
 IF TG_OP='DELETE' THEN parent:=OLD.mining_id; entry_owner:=OLD.user_id; ELSE parent:=NEW.mining_id; entry_owner:=NEW.user_id; END IF;
 SELECT user_id INTO owner_id FROM public.mining WHERE id=parent FOR UPDATE;
 IF NOT FOUND THEN IF TG_OP='DELETE' THEN RETURN OLD; ELSE RAISE EXCEPTION 'NOT_FOUND'; END IF; END IF;
 IF owner_id<>entry_owner OR (auth.uid() IS NOT NULL AND owner_id<>auth.uid()) THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 SELECT COALESCE(sum(btc) FILTER(WHERE kind='add'),0),COALESCE(sum(btc) FILTER(WHERE kind='buy'),0),COALESCE(sum(btc) FILTER(WHERE kind='withdraw'),0),COALESCE(sum(btc) FILTER(WHERE kind='return'),0),COALESCE(sum(usd_amount) FILTER(WHERE kind='buy'),0),COALESCE(sum(btc) FILTER(WHERE kind='add' AND price_usd IS NOT NULL),0),COALESCE(sum(usd_amount) FILTER(WHERE kind='add' AND price_usd IS NOT NULL),0) INTO v_mined,v_bought,v_withdrawn,v_returned,v_cost,v_priced,v_value FROM public.mining_entries WHERE mining_id=parent AND user_id=owner_id;
 IF v_returned>v_withdrawn THEN RAISE EXCEPTION 'RETURN_EXCEEDS_WITHDRAWN'; END IF;
 IF v_mined+v_bought-v_withdrawn+v_returned<0 THEN RAISE EXCEPTION 'NOT_ENOUGH'; END IF;
 UPDATE public.mining SET mined_btc=v_mined,purchased_btc=v_bought,withdrawn_btc=v_withdrawn,returned_btc=v_returned,purchased_usd=v_cost,priced_mined_btc=v_priced,mined_value_usd=v_value WHERE id=parent AND user_id=owner_id;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END; $$;
CREATE TRIGGER recalculate_mining_history AFTER INSERT OR UPDATE OR DELETE ON public.mining_entries FOR EACH ROW EXECUTE FUNCTION public.recalculate_mining_history();