import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, Leaf, Check, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usernameSchema, type ChessProfile } from "@/lib/chesscom-input";
import { checkChessUsername, importGames, logGroveEvent } from "@/lib/import-games.functions";
import { splitPgns } from "@/lib/grove";
import { importedGameRecord } from "@/lib/grove-import-adapter";
import { loadPlayer, savePlayer, saveImportedGames, type GameRecord, type PlayerRecord } from "@/lib/grove-storage";
import { useGroveDevice } from "./device-provider";
import { useGroveCloud } from "./cloud-provider";
import { SproutingSeed } from "./sprouting-seed";

export function Onboarding() {
  const { player, refresh } = useGroveDevice();
  const cloud = useGroveCloud();
  const navigate = useNavigate();
  const checkUsername = useServerFn(checkChessUsername);
  const fetchGames = useServerFn(importGames);
  const logEvent = useServerFn(logGroveEvent);
  const [username, setUsername] = useState(player?.chesscom_username ?? "");
  const [profile, setProfile] = useState<ChessProfile | null>(null);
  const [step, setStep] = useState<"username" | "confirm" | "importing">("username");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("Gathering your games...");
  const [stopping, setStopping] = useState(false);
  const cancel = useRef(false);
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; cancel.current = true; }; }, []);

  async function findPlayer(event: FormEvent) {
    event.preventDefault();
    const parsed = usernameSchema.safeParse(username);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check your username."); return; }
    setChecking(true); setError(null);
    try {
      const result = await checkUsername({ data: { username: parsed.data } });
      if (!mounted.current) return;
      if (!result.ok) { setError(result.error); return; }
      setProfile(result.profile); setStep("confirm");
    } catch { if (mounted.current) setError("Couldn't reach Chess.com. Check your connection and try again."); }
    finally { if (mounted.current) setChecking(false); }
  }

  async function beginImport() {
    if (!profile || running.current) return;
    running.current = true; cancel.current = false;
    setStopping(false); setError(null); setStep("importing"); setMessage("Gathering your games...");
    try {
      const storedPlayer = await loadPlayer();
      const nextPlayer: PlayerRecord = {
        player_id: storedPlayer?.player_id ?? crypto.randomUUID(),
        chesscom_username: profile.username,
        unlock_class: storedPlayer?.unlock_class ?? null,
        start_snapshot: storedPlayer?.start_snapshot ?? null,
        planted_at: storedPlayer?.planted_at ?? new Date().toISOString(),
        last_import_at: storedPlayer?.last_import_at ?? null,
      };
      // Save the local identity first so a reload can resume an interrupted import.
      await savePlayer(nextPlayer);
      if (!storedPlayer?.chesscom_username) {
        void logEvent({ data: { type: "sign_up" } }).catch(() => undefined);
        window.__lovableEvents?.track?.("project.sign_up", {});
      }
      while (!cancel.current) {
        const result = await fetchGames({ data: { username: profile.username } });
        if (cancel.current) break;
        if (!result.ok) {
          if (result.retryAfter !== null) {
            for (let remaining = result.retryAfter; remaining > 0 && !cancel.current; remaining--) {
              setMessage(`Chess.com is taking a breather. Trying again in ${remaining}s...`);
              await new Promise((resolve) => setTimeout(resolve, 1000));
            }
            if (!cancel.current) setMessage("Gathering your games...");
            continue;
          }
          throw new Error(result.error);
        }
        const pgns = splitPgns(result.pgn);
        const records: GameRecord[] = [];
        let skipped = 0;
        setMessage("Your games are here. Planting them on this device...");
        for (let index = 0; index < pgns.length; index++) {
          if (cancel.current) break;
          const pgn = pgns[index];
          if (!pgn) continue;
          const record = importedGameRecord(pgn, profile.username, nextPlayer.player_id);
          if (record) records.push(record);
          else skipped++;
          // Yield between small batches so the seedling stays responsive on phones.
          if (index % 25 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
        }
        if (cancel.current) break;
        const added = await saveImportedGames(nextPlayer, records, new Date().toISOString());
        void logEvent({ data: { type: "import_done" } }).catch(() => undefined);
        window.__lovableEvents?.track?.("project.import_done", { games_imported: added });
        await refresh(skipped);
        await navigate({ to: "/", replace: true });
        return;
      }
      if (mounted.current) { setStep("confirm"); setError("Import paused. Your saved progress is safe; try again when you're ready."); }
    } catch (error) {
      if (mounted.current) {
        setStep("confirm");
        setError(error instanceof Error ? error.message : "Something interrupted the import. Please try again.");
      }
    } finally { running.current = false; if (mounted.current) setStopping(false); }
  }

  if (step === "importing") {
    return (
      <section className="flex min-h-[calc(100svh-140px)] flex-col justify-center pb-8">
        <div className="text-center"><h1 className="text-2xl font-medium">A new beginning.</h1></div>
        <SproutingSeed message={message} />
        <Button variant="ghost" className="mx-auto min-h-11 text-muted-foreground" disabled={stopping} onClick={() => { cancel.current = true; setStopping(true); setMessage("Finishing the current request, then pausing..."); }}>
          <ArrowLeft />{stopping ? "Pausing..." : "Stop for now"}
        </Button>
      </section>
    );
  }

  return (
    <section className="pb-8 pt-6">
      <div className="mb-10 flex items-center gap-2 text-sm text-moss"><Leaf className="size-4" /><span>A fresh start</span></div>
      <h1 className="max-w-sm text-[32px] font-medium leading-tight">Your Grove<br />starts here.</h1>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Every game is a starting point.</p>
      {step === "username" ? (
        <form onSubmit={findPlayer} className="mt-10 space-y-5">
          <div className="space-y-2.5">
            <label htmlFor="chess-username" className="text-sm">Your Chess.com username</label>
            <Input id="chess-username" value={username} onChange={(event) => setUsername(event.target.value)} className="h-14 bg-card text-base" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" maxLength={25} placeholder="Username" disabled={checking} aria-describedby={error ? "onboarding-error" : undefined} aria-invalid={Boolean(error)} />
          </div>
          {error && <p id="onboarding-error" role="alert" className="text-sm leading-relaxed text-rust">{error}</p>}
          <Button type="submit" className="h-14 w-full justify-between px-5" disabled={checking}>
            {checking ? "Finding your profile..." : "Check username"}<ArrowRight />
          </Button>
        </form>
      ) : profile && (
        <div className="mt-9 space-y-5">
          <p className="text-sm text-muted-foreground">Is this you?</p>
          <div className="flex items-center gap-4 rounded-lg border border-border bg-card p-5">
            {profile.avatar ? <img src={profile.avatar} alt="Player avatar" className="size-16 shrink-0 rounded-lg object-cover" /> : <Leaf aria-hidden="true" className="size-12 shrink-0 text-moss" />}
            <div className="min-w-0 flex-1">
              <p className="break-words font-medium">{profile.name ?? profile.username}</p>
              <p className="mt-1 break-all text-sm text-muted-foreground">@{profile.username}</p>
            </div>
            <Check className="size-5 shrink-0 text-moss" aria-hidden="true" />
          </div>
          {error && <p role="alert" className="text-sm leading-relaxed text-rust">{error}</p>}
          <Button className="h-14 w-full justify-between px-5" onClick={() => void beginImport()}>Import my games<ArrowRight /></Button>
          <Button variant="ghost" className="min-h-11 px-0 text-muted-foreground" onClick={() => { setStep("username"); setError(null); }}><ArrowLeft />Different username</Button>
        </div>
      )}
      {step === "username" && (cloud.user
        ? <p role="status" className="mt-6 text-sm leading-relaxed text-muted-foreground">{cloud.message ?? (cloud.status === "syncing" ? "Looking for your tree..." : `Signed in as ${cloud.user.email ?? "you"}. No saved tree yet, so start with your username.`)}</p>
        : <Button variant="link" className="mt-6 min-h-11 px-0 text-muted-foreground underline" onClick={() => cloud.openSave("restore")}>Already growing? Sign in</Button>)}
      <div className="mt-10 flex items-start gap-2.5 border-t border-border pt-5 text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-moss" aria-hidden="true" />
        <p>No account. No password. Saved on this device.<br />Clearing site data removes your progress.</p>
      </div>
    </section>
  );
}