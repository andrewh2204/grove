import { useEffect, useState } from "react";
import { CloudUpload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGroveCloud } from "./cloud-provider";

const SNOOZE_KEY = "grove-save-card-hidden-until";
const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;

// A gentle, dismissible nudge to save the tree. Never blocks anything.
export function KeepTreeSafeCard() {
  const { user, openSave } = useGroveCloud();
  const [hidden, setHidden] = useState(true); // decided after hydration from device storage
  useEffect(() => { setHidden(Number(localStorage.getItem(SNOOZE_KEY) ?? 0) > Date.now()); }, []);
  if (user || hidden) return null;
  return (
    <aside aria-label="Keep your tree safe" className="mt-5 rounded-lg border border-border bg-card p-5">
      <div className="flex items-start gap-3">
        <CloudUpload className="mt-0.5 size-5 shrink-0 text-moss" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-medium">Keep your tree safe</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Save it with your email or Google so it's never lost and grows on any device.</p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <Button variant="secondary" className="min-h-11 flex-1" onClick={() => openSave("save")}>Save</Button>
        <Button variant="ghost" className="min-h-11 flex-1 text-muted-foreground" onClick={() => { localStorage.setItem(SNOOZE_KEY, String(Date.now() + THREE_DAYS)); setHidden(true); }}>Not now</Button>
      </div>
    </aside>
  );
}
