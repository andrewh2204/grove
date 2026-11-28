REVOKE ALL ON TABLE public.events FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.events TO anon, authenticated;
GRANT ALL ON TABLE public.events TO service_role;
REVOKE ALL ON SEQUENCE public.events_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SEQUENCE public.events_id_seq TO anon, authenticated, service_role;