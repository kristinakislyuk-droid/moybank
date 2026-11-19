ALTER TABLE public.transactions
  ADD COLUMN currency TEXT NOT NULL DEFAULT 'BYN' CHECK (currency IN ('BYN', 'RUB', 'USD', 'EUR'));