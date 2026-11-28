import { ChevronRight, Leaf, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useGroveDevice } from "./device-provider";

// A shared, quiet control: background work never replaces the current screen.
export function AnalysisPill() {
  const { analysis, retryAnalysis, games, tree } = useGroveDevice();
  if (analysis.status === "idle") return null;
  const completed = analysis.status === "waiting" ? tree?.gamesAnalyzed ?? 0 : analysis.completed;
  const total = analysis.status === "waiting" ? games : analysis.total;
  const label = analysis.status === "error" ? "Game reading paused" : `Reading your games: ${completed} of ${total}`;
  return (
    <div className="pb-3">
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="secondary" className="min-h-11 max-w-full gap-2 rounded-full px-3 text-xs font-normal">
            <Leaf className={analysis.status === "error" ? "shrink-0 text-rust" : "shrink-0 text-moss"} aria-hidden="true" />
            <span className="whitespace-normal text-left">{label}</span>
            <ChevronRight className="shrink-0 text-muted-foreground" aria-hidden="true" />
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[80svh] w-[calc(100%-32px)] overflow-y-auto rounded-lg pt-16 [&>button]:min-h-11 [&>button]:min-w-11 [&>button]:flex [&>button]:items-center [&>button]:justify-center">
          <DialogTitle>Reading your games</DialogTitle>
          <DialogDescription>{completed} of {total} games saved with analysis.</DialogDescription>
          {analysis.game && <div className="space-y-2 border-y border-border py-4 text-sm">
            <p className="break-words">{analysis.game.white} vs {analysis.game.black}</p>
            <p className="text-muted-foreground">{analysis.game.date}</p>
            <p>Current game: {Math.round(analysis.fraction * 100)}%</p>
            <progress aria-label="Current game analysis" value={analysis.fraction} max={1} className="h-2 w-full accent-moss" />
          </div>}
          {analysis.status === "waiting" && <p className="text-sm text-muted-foreground">Waiting for the reading turn. Another Grove tab may be reading your games.</p>}
          {analysis.status === "error" ? <>
            <p role="alert" className="break-words text-sm text-rust">{analysis.error}</p>
            <Button variant="secondary" className="min-h-11" onClick={retryAnalysis}><RotateCcw aria-hidden="true" />Try again</Button>
          </> : <p className="text-sm leading-relaxed text-muted-foreground">Completed games are saved on this device. You can keep exploring; if you close Grove, reading resumes next time.</p>}
        </DialogContent>
      </Dialog>
    </div>
  );
}