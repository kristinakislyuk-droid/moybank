ALTER TABLE public.savings_goals DROP CONSTRAINT savings_goals_target_amount_check;
ALTER TABLE public.savings_goals ADD CONSTRAINT savings_goals_target_amount_check CHECK (target_amount >= 0);