CREATE TABLE public.section_settings(user_id uuid PRIMARY KEY DEFAULT auth.uid(),mining_title text NOT NULL DEFAULT 'Майнинг биткоина' CHECK(length(trim(mining_title)) BETWEEN 1 AND 80),stocks_title text NOT NULL DEFAULT 'Акции Мосбиржи' CHECK(length(trim(stocks_title)) BETWEEN 1 AND 80));
GRANT SELECT,INSERT,UPDATE ON public.section_settings TO authenticated;
GRANT ALL ON public.section_settings TO service_role;
ALTER TABLE public.section_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner section names" ON public.section_settings FOR ALL TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
CREATE FUNCTION public.rename_investment_section(p_section text,p_name text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
IF p_section IS NULL OR p_section NOT IN ('mining','stocks') OR p_name IS NULL OR length(trim(p_name)) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
INSERT INTO public.section_settings(user_id,mining_title,stocks_title) VALUES(auth.uid(),CASE WHEN p_section='mining' THEN trim(p_name) ELSE 'Майнинг биткоина' END,CASE WHEN p_section='stocks' THEN trim(p_name) ELSE 'Акции Мосбиржи' END)
ON CONFLICT(user_id) DO UPDATE SET mining_title=CASE WHEN p_section='mining' THEN trim(p_name) ELSE section_settings.mining_title END,stocks_title=CASE WHEN p_section='stocks' THEN trim(p_name) ELSE section_settings.stocks_title END;
END; $$;
REVOKE ALL ON FUNCTION public.rename_investment_section(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.rename_investment_section(text,text) TO authenticated,service_role;