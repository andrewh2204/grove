CREATE TABLE public.players (
  player_id uuid PRIMARY KEY,
  chesscom_username text,
  unlock_class text DEFAULT NULL,
  start_snapshot jsonb,
  planted_at timestamptz NOT NULL DEFAULT now(),
  last_import_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.games (
  player_id uuid NOT NULL,
  id text NOT NULL,
  pgn text NOT NULL,
  color text,
  result text,
  date text,
  time text,
  tclass text,
  opening text,
  white_elo int,
  black_elo int,
  analysis jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, id)
);
CREATE TABLE public.leaves (
  player_id uuid NOT NULL,
  line_id text NOT NULL,
  progress jsonb,
  custom_line jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, line_id)
);
CREATE TABLE public.weeds_pulled (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL,
  game_id text NOT NULL,
  ply int NOT NULL,
  solved boolean NOT NULL DEFAULT false,
  at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, game_id, ply, at)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.players, public.games, public.leaves, public.weeds_pulled TO authenticated;
GRANT ALL ON public.players, public.games, public.leaves, public.weeds_pulled TO service_role;

ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weeds_pulled ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Players manage their own player row" ON public.players FOR ALL TO authenticated
  USING ((select auth.uid()) = player_id) WITH CHECK ((select auth.uid()) = player_id);
CREATE POLICY "Players manage their own games" ON public.games FOR ALL TO authenticated
  USING ((select auth.uid()) = player_id) WITH CHECK ((select auth.uid()) = player_id);
CREATE POLICY "Players manage their own leaves" ON public.leaves FOR ALL TO authenticated
  USING ((select auth.uid()) = player_id) WITH CHECK ((select auth.uid()) = player_id);
CREATE POLICY "Players manage their own pulled weeds" ON public.weeds_pulled FOR ALL TO authenticated
  USING ((select auth.uid()) = player_id) WITH CHECK ((select auth.uid()) = player_id);