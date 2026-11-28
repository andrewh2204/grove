CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER players_touch_updated_at BEFORE INSERT OR UPDATE ON public.players FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER games_touch_updated_at BEFORE INSERT OR UPDATE ON public.games FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER leaves_touch_updated_at BEFORE INSERT OR UPDATE ON public.leaves FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE INDEX games_player_updated_idx ON public.games (player_id, updated_at);
CREATE INDEX leaves_player_updated_idx ON public.leaves (player_id, updated_at);