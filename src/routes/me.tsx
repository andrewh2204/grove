import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BarChart3, Check, ChevronLeft, ChevronRight, Cloud, Share2, CloudOff, Coffee, Download, LogOut, Mail, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { growthSince, countLeaves } from "@/lib/grove";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useGroveCloud } from "@/components/grove/cloud-provider";
import { useGroveDevice } from "@/components/grove/device-provider";
import { StatsView } from "@/components/grove/stats-view";
import { GamesSyncCard } from "@/components/grove/games-sync-card";
import { grovePageHead } from "@/lib/grove-page-head";
import { deleteAllDeviceData, loadWeedsPulled, subscribeDeviceChanges } from "@/lib/grove-storage";

export const Route = createFileRoute("/me")({
  head: () => grovePageHead("Me", "Your personal chess progress and growth in Grove."),
  validateSearch: (search: Record<string, unknown>): { view?: "privacy" | "stats" } => (search["view"] === "privacy" || search["view"] === "stats" ? { view: search["view"] } : {}),
  component: MePage,
});

function MePage() {
  const { view } = Route.useSearch();
  return view === "privacy" ? <Privacy /> : view === "stats" ? <StatsView /> : <Me />;
}

const SOURCE_URL = "https://github.com/andrewh2204/grove";
const FEEDBACK = "mailto:anderh2204@gmail.com?subject=Grove%20feedback";
// Andrew's Ko-fi page. The tip button stays hidden while this is empty.
const TIP_URL = "https://ko-fi.com/nonlthlbcn";

/** Android/desktop Chrome offer an install prompt; iPhone needs Share → Add to Home Screen. */
function useInstall() {
  const [prompt, setPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    setInstalled(window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true);
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e); };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  const ios = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
  return { installed, ios, canPrompt: !!prompt, install: async () => { await prompt?.prompt(); setPrompt(null); } };
}

function Me() {
  const { user, status, message, openSave, signOut } = useGroveCloud();
  const { player, tree, games } = useGroveDevice();
  const [pulled, setPulled] = useState(0);
  const load = useCallback(async () => { if (player?.player_id) setPulled((await loadWeedsPulled(player.player_id)).filter((w) => w.solved).length); }, [player?.player_id]);
  useEffect(() => { void load(); return subscribeDeviceChanges(() => { void load(); }); }, [load]);
  const install = useInstall();
  const growth = tree && player?.start_snapshot ? growthSince(tree, player.start_snapshot) : null;
  const leaves = tree ? countLeaves(tree) : null;
  const planted = player?.planted_at ? new Date(player.planted_at).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : null;

  return (
    <section className="pb-10">
      <div className="border-b border-border pb-7 pt-5">
        <h1 className="text-[32px] font-medium leading-tight">Me</h1>
        <p className="mt-2 text-sm text-muted-foreground">Growing at your own pace{player?.chesscom_username ? `, @${player.chesscom_username}` : ""}.</p>
      </div>

      {tree && <div className="mt-6 grid grid-cols-2 gap-3">
        <Stat label="Grove level" value={tree.level ?? "—"} sub={`Unlocked up to ${tree.rating ?? "—"}`} />
        <Stat label="Rings" value={tree.rings} sub="One for every 100 rating" />
        <Stat label="Leaves grown" value={leaves?.leaves ?? 0} sub={`${leaves?.buds ?? 0} buds to learn`} />
        <Stat label="Diseases treated" value={pulled} sub={`${games.toLocaleString()} games read`} />
      </div>}
      {games > 0 && <Link to="/me" search={{ view: "stats" }} className="mt-3 flex min-h-14 items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
        <BarChart3 className="size-5 shrink-0 text-moss" aria-hidden="true" />
        <span className="min-w-0 flex-1"><span className="block font-medium">Your stats</span><span className="block truncate text-xs text-muted-foreground">Highest rating, brilliant moves, blunders, openings and more</span></span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>}
      {growth && <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        Since you planted{planted ? ` on ${planted}` : ""}: {growth.leavesGrown > 0 ? `${growth.leavesGrown} new leaves` : "no new leaves yet"}{growth.ratingGained ? `, ${growth.ratingGained > 0 ? "+" : ""}${growth.ratingGained} rating` : ""}.
      </p>}

      <div className="mt-6 rounded-lg border border-border bg-card p-5">
        {user ? (
          <>
            <div className="flex items-start gap-3">
              {status === "saved" || status === "syncing" ? <Cloud className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" /> : <CloudOff className="mt-0.5 size-5 shrink-0 text-dry-leaf" aria-hidden="true" />}
              <div className="min-w-0">
                <p className="font-medium">{status === "conflict" ? "Not saving right now" : "Saved to the cloud"}</p>
                <p className="mt-1 break-all text-sm text-muted-foreground">{user.email}</p>
                <p role="status" className="mt-2 text-xs leading-relaxed text-muted-foreground">{message ?? (status === "syncing" ? "Saving your latest growth..." : "Your tree grows on any device you sign in on.")}</p>
              </div>
            </div>
            <Button variant="ghost" className="mt-4 min-h-11 px-0 text-muted-foreground" onClick={() => void signOut()}><LogOut />Sign out</Button>
            <p className="text-xs text-muted-foreground">Signing out keeps your tree on this device.</p>
          </>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <Smartphone className="mt-0.5 size-5 shrink-0 text-dry-leaf" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-medium">Only on this device</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Save it with your email or Google so it's never lost and grows on any device.</p>
              </div>
            </div>
            <Button className="mt-4 min-h-11 w-full" onClick={() => openSave("save")}>Save my tree</Button>
          </>
        )}
      </div>

      <GamesSyncCard />

      {!install.installed && <div className="mt-4 rounded-lg border border-border bg-card p-5">
        <div className="flex items-start gap-3">
          <Download className="mt-0.5 size-5 shrink-0 text-moss" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-medium">Put Grove on your home screen</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{install.ios ? "In Safari, tap the Share button, then Add to Home Screen." : install.canPrompt ? "It opens like an app, full screen." : "In your browser menu, choose Install app or Add to Home screen."}</p>
          </div>
        </div>
        {install.canPrompt && <Button variant="secondary" className="mt-4 min-h-11 w-full" onClick={() => void install.install()}>Install Grove</Button>}
      </div>}

      <div className="mt-8 space-y-1">
        <h2 className="text-base font-medium">Help Grove grow</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">Grove is free with no ads or paywalls. Ideas, bugs, or a line that felt wrong? Tell me.</p>
        <div className="mt-2 flex flex-wrap gap-x-6">
          <ShareGrove />
          {TIP_URL && <a href={TIP_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm text-primary"><Coffee className="size-4" aria-hidden="true" />Leave a tip</a>}
          <a href={FEEDBACK} className="inline-flex min-h-11 items-center gap-2 text-sm text-primary"><Mail className="size-4" aria-hidden="true" />Send feedback</a>
        </div>
      </div>

      <div className="mt-8 space-y-1">
        <h2 className="text-base font-medium">Your data</h2>
        <div className="flex flex-wrap items-center gap-x-6">
          <Link to="/me" search={{ view: "privacy" }} className="inline-flex min-h-11 items-center gap-2 text-sm text-primary"><ShieldCheck className="size-4" aria-hidden="true" />Privacy: what Grove keeps</Link>
          <DeleteData signedIn={!!user} userId={user?.id ?? null} />
        </div>
      </div>

      <div className="mt-8 space-y-2 text-xs leading-relaxed text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">Credits</h2>
        <p>Grove is open source under the GNU GPL v3. <a className="underline" href={SOURCE_URL} target="_blank" rel="noreferrer">Source code</a>.</p>
        <p>Game analysis by <a className="underline" href="https://stockfishchess.org" target="_blank" rel="noreferrer">Stockfish</a> (GPL v3), running on your device. Move rules by <a className="underline" href="https://github.com/jhlywa/chess.js" target="_blank" rel="noreferrer">chess.js</a> (BSD 2-Clause).</p>
        <p>Games are read from Chess.com's public data. Grove is not made by or affiliated with Chess.com.</p>
      </div>
    </section>
  );
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub: string }) {
  return <div className="rounded-lg bg-card p-4">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className="mt-1 text-2xl font-medium">{value}</p>
    <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
  </div>;
}

function DeleteData({ signedIn, userId }: { signedIn: boolean; userId: string | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function wipe() {
    setBusy(true); setError(null);
    try {
      if (signedIn && userId) {
        for (const table of ["weeds_pulled", "leaves", "games", "players"] as const) {
          const { error } = await supabase.from(table).delete().eq("player_id", userId);
          if (error) throw new Error("Couldn't delete your cloud save. Check your connection, then try again.");
        }
        await supabase.auth.signOut();
      }
      await deleteAllDeviceData();
      window.location.replace("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }
  return <Dialog>
    <DialogTrigger asChild>
      <Button variant="ghost" className="min-h-11 px-0 text-muted-foreground"><Trash2 aria-hidden="true" />Delete my data</Button>
    </DialogTrigger>
    <DialogContent className="w-[calc(100%-32px)] rounded-lg [&>button]:min-h-11 [&>button]:min-w-11 [&>button]:flex [&>button]:items-center [&>button]:justify-center">
      <DialogTitle>Delete everything?</DialogTitle>
      <DialogDescription className="leading-relaxed">
        This removes your tree, games, leaves and history from this device{signedIn ? " and from your cloud save" : ""}. It can't be undone. Your Chess.com account isn't touched.
      </DialogDescription>
      {error && <p role="alert" className="text-sm text-rust">{error}</p>}
      <Button variant="destructive" className="min-h-11 w-full" disabled={busy} onClick={() => void wipe()}>{busy ? "Deleting..." : "Delete everything"}</Button>
    </DialogContent>
  </Dialog>;
}

function Privacy() {
  const navigate = useNavigate();
  return <section className="pb-10 pt-5">
    <Button variant="ghost" className="min-h-11 px-0 text-muted-foreground" onClick={() => void navigate({ to: "/me" })}><ChevronLeft aria-hidden="true" />Back</Button>
    <h1 className="mt-2 text-[32px] font-medium leading-tight">Privacy</h1>
    <p className="mt-2 text-sm text-muted-foreground">Short version: your games stay on your device unless you choose to save them. No ads, no selling data.</p>
    <div className="mt-6 space-y-6 text-sm leading-relaxed">
      <Block title="What stays on your device">Your imported games, the engine's analysis of them, your tree, leaves, diseases treated and training history are kept in this browser. Stockfish runs on your device, so your games aren't sent anywhere to be analysed.</Block>
      <Block title="Importing from Chess.com">To fetch your games, Grove asks Chess.com's public data service for the username you type. That request passes through Grove's server so it works in every browser. Grove doesn't keep it there.</Block>
      <Block title="Cloud save (only if you choose it)">If you tap Save my tree, you sign in with your email or Google. Your tree, games and progress are then stored in Grove's database so you can use them on other devices. Only you can read them.</Block>
      <Block title="Counts and crash reports">Grove counts two anonymous events, a new player starting and an import finishing, with no name or username attached. To count how many different players use Grove, the database turns your Chess.com username into a scrambled code that can't be turned back into the name, and keeps only that code and when it was last used. The hosting service keeps basic visit counts and may receive crash reports with the page and error message, never your games.</Block>
      <Block title="What Grove never does">No ads, no tracking cookies, no selling or sharing your data. Tips are optional and handled by Ko-fi, not Grove.</Block>
      <Block title="Deleting it">On the Me tab, Delete my data wipes this device and your cloud save. To remove your sign-in itself, email anderh2204@gmail.com.</Block>
    </div>
    <p className="mt-8 text-xs text-muted-foreground">Last updated November 2026.</p>
  </section>;
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return <div><h2 className="text-base font-medium">{title}</h2><p className="mt-1 text-muted-foreground">{children}</p></div>;
}

/** Share Grove with a friend: the phone's share sheet where there is one, otherwise copy the link. */
function ShareGrove() {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.origin;
    const data = { title: "Grove", text: "Grove is a free chess trainer that learns from your own games. Try it:", url };
    try {
      if (navigator.share) { await navigator.share(data); return; }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return; // they closed the share sheet
    }
    try { await navigator.clipboard.writeText(url); } catch {
      // older browsers: select-and-copy fallback
      const t = document.createElement("textarea"); t.value = url; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); } finally { t.remove(); }
    }
    setCopied(true); window.setTimeout(() => setCopied(false), 2500);
  }
  return <button type="button" onClick={() => void share()} className="inline-flex min-h-11 items-center gap-2 text-sm text-primary">
    {copied ? <Check className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
    <span aria-live="polite">{copied ? "Link copied" : "Share with a friend"}</span>
  </button>;
}
