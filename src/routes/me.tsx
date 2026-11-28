import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Cloud, CloudOff, Download, LogOut, Mail, Smartphone } from "lucide-react";
import { growthSince, countLeaves } from "@/lib/grove";
import { Button } from "@/components/ui/button";
import { useGroveCloud } from "@/components/grove/cloud-provider";
import { useGroveDevice } from "@/components/grove/device-provider";
import { grovePageHead } from "@/lib/grove-page-head";
import { loadWeedsPulled, subscribeDeviceChanges } from "@/lib/grove-storage";

export const Route = createFileRoute("/me")({
  head: () => grovePageHead("Me", "Your personal chess progress and growth in Grove."),
  component: Me,
});

const SOURCE_URL = "https://github.com/andrewh2204/grove";
const FEEDBACK = "mailto:anderh2204@gmail.com?subject=Grove%20feedback";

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
        <a href={FEEDBACK} className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm text-primary"><Mail className="size-4" aria-hidden="true" />Send feedback</a>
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
