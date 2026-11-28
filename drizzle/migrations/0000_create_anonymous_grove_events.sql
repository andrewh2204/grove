CREATE TABLE public.events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type text NOT NULL CHECK (type IN ('sign_up', 'visit', 'leaf_grown', 'weed_pulled', 'import_done')),
  at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.events TO anon, authenticated;
GRANT ALL ON public.events TO service_role;
GRANT USAGE ON SEQUENCE public.events_id_seq TO anon, authenticated, service_role;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors can add anonymous event counts" ON public.events FOR INSERT TO anon, authenticated WITH CHECK (type IN ('sign_up', 'visit', 'leaf_grown', 'weed_pulled', 'import_done'));