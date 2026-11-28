import { createFileRoute } from "@tanstack/react-router";
import { Cloud, CloudOff, LogOut, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGroveCloud } from "@/components/grove/cloud-provider";
import { grovePageHead } from "@/lib/grove-page-head";

export const Route = createFileRoute("/me")({
  head: () => grovePageHead("Me", "Your personal chess progress and growth in Grove."),
  component: Me,
});

function Me() {
  const { user, status, message, openSave, signOut } = useGroveCloud();
  return (
    <section className="pb-10">
      <div className="border-b border-border pb-7 pt-5">
        <h1 className="text-[32px] font-medium leading-tight">Me</h1>
        <p className="mt-2 text-sm text-muted-foreground">Growing at your own pace.</p>
      </div>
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
    </section>
  );
}
