CREATE TABLE public.kid_loans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(), person text NOT NULL CHECK(length(trim(person)) BETWEEN 1 AND 60), amount numeric(20,8) NOT NULL CHECK(amount>0 AND amount::text NOT IN ('NaN','Infinity','-Infinity')), currency text NOT NULL CHECK(currency IN ('BYN','RUB','USD','EUR','BTC')), issued_on date NOT NULL, due_date date, returned_on date CHECK(returned_on IS NULL OR returned_on>=issued_on), note text, debit_entry_id uuid NOT NULL UNIQUE, credit_entry_id uuid UNIQUE, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.kid_loans TO authenticated;
GRANT ALL ON public.kid_loans TO service_role;
ALTER TABLE public.kid_loans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads child loans" ON public.kid_loans FOR SELECT TO authenticated USING(user_id=auth.uid());
ALTER TABLE public.kid_capital ADD COLUMN loan_id uuid REFERENCES public.kid_loans(id);
ALTER TABLE public.kid_loans ADD CONSTRAINT kid_loan_debit_entry FOREIGN KEY(debit_entry_id) REFERENCES public.kid_capital(id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.kid_loans ADD CONSTRAINT kid_loan_credit_entry FOREIGN KEY(credit_entry_id) REFERENCES public.kid_capital(id) DEFERRABLE INITIALLY DEFERRED;
CREATE FUNCTION public.guard_kid_loan_entry() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v public.kid_loans;
BEGIN
 IF TG_OP IN ('UPDATE','DELETE') THEN
  IF OLD.loan_id IS NOT NULL THEN RAISE EXCEPTION 'LOAN_ENTRY_READ_ONLY'; END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 END IF;
 IF NEW.loan_id IS NOT NULL THEN
  SELECT * INTO v FROM public.kid_loans WHERE id=NEW.loan_id;
  IF NOT FOUND OR NEW.user_id<>v.user_id OR NEW.currency<>v.currency OR NEW.usd_amount IS NOT NULL OR NOT (
    (NEW.id=v.debit_entry_id AND NEW.amount=-v.amount AND NEW.occurred_on=v.issued_on) OR
    (NEW.id=v.credit_entry_id AND NEW.amount=v.amount AND NEW.occurred_on=v.returned_on)
  ) IS TRUE THEN RAISE EXCEPTION 'INVALID_LOAN_ENTRY'; END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER guard_kid_loan_entry BEFORE INSERT OR UPDATE OR DELETE ON public.kid_capital FOR EACH ROW EXECUTE FUNCTION public.guard_kid_loan_entry();
CREATE FUNCTION public.issue_kid_loan(p_person text,p_amount numeric,p_currency text,p_issued_on date,p_due_date date,p_note text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_user uuid:=auth.uid(); v_balance numeric; v_id uuid:=gen_random_uuid(); v_entry uuid:=gen_random_uuid();
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text,0));
 IF p_amount IS NULL OR p_amount<=0 OR p_amount::text IN ('NaN','Infinity','-Infinity') OR p_currency IS NULL OR p_currency NOT IN ('BYN','RUB','USD','EUR','BTC') OR p_amount<>round(p_amount,CASE WHEN p_currency='BTC' THEN 8 ELSE 2 END) THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
 IF p_person IS NULL OR length(trim(p_person)) NOT BETWEEN 1 AND 60 OR p_issued_on IS NULL OR (p_due_date IS NOT NULL AND p_due_date<p_issued_on) THEN RAISE EXCEPTION 'INVALID_DETAILS'; END IF;
 SELECT COALESCE(sum(CASE WHEN usd_amount IS NOT NULL AND p_currency='USD' THEN usd_amount WHEN usd_amount IS NULL AND currency=p_currency THEN amount ELSE 0 END),0) INTO v_balance FROM public.kid_capital WHERE user_id=v_user;
 IF v_balance<p_amount THEN RAISE EXCEPTION 'NOT_ENOUGH'; END IF;
 INSERT INTO public.kid_loans(id,user_id,person,amount,currency,issued_on,due_date,note,debit_entry_id) VALUES(v_id,v_user,trim(p_person),p_amount,p_currency,p_issued_on,p_due_date,nullif(trim(p_note),''),v_entry);
 INSERT INTO public.kid_capital(id,user_id,amount,currency,occurred_on,note,loan_id) VALUES(v_entry,v_user,-p_amount,p_currency,p_issued_on,'Выдано в долг: '||trim(p_person),v_id);
 RETURN v_id;
END; $$;
CREATE FUNCTION public.return_kid_loan(p_id uuid,p_returned_on date) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_user uuid:=auth.uid(); v public.kid_loans; v_entry uuid:=gen_random_uuid();
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text,0));
 SELECT * INTO v FROM public.kid_loans WHERE id=p_id AND user_id=v_user FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 IF v.returned_on IS NOT NULL THEN RAISE EXCEPTION 'ALREADY_RETURNED'; END IF;
 IF p_returned_on IS NULL OR p_returned_on<v.issued_on THEN RAISE EXCEPTION 'INVALID_DATE'; END IF;
 UPDATE public.kid_loans SET returned_on=p_returned_on,credit_entry_id=v_entry WHERE id=v.id AND user_id=v_user;
 INSERT INTO public.kid_capital(id,user_id,amount,currency,occurred_on,note,loan_id) VALUES(v_entry,v_user,v.amount,v.currency,p_returned_on,'Возврат долга: '||v.person,v.id);
END; $$;
REVOKE ALL ON FUNCTION public.guard_kid_loan_entry() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.issue_kid_loan(text,numeric,text,date,date,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.return_kid_loan(uuid,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.issue_kid_loan(text,numeric,text,date,date,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.return_kid_loan(uuid,date) TO authenticated,service_role;