import { Leaf, LockKeyhole } from "lucide-react";
import type { TodayStep, TreeSummary } from "@/lib/grove-tree-summary";

const statusLabels = {
  leaf: "Leaf · mastered",
  dry: "Dry leaf · review due",
  bud: "Bud · ready to learn",
  closed: "Not ready · complete the previous line",
};
const statusColors = { leaf: "text-moss", dry: "text-dry-leaf", bud: "text-foreground", closed: "text-muted-foreground" };
const timeControls: Record<string, string> = { rapid: "Rapid", blitz: "Blitz", bullet: "Bullet", daily: "Daily", other: "Other" };

// A text-only view of the library's result, not a separate chess calculation.
export function GrowthSummary({ tree, plan }: { tree: TreeSummary; plan: TodayStep[] }) {
  return <div className="divide-y divide-border">
    <section className="py-7" aria-labelledby="growth-heading">
      <h2 id="growth-heading" className="text-lg font-medium">Your growth</h2>
      <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-5">
        <div><dt className="text-xs text-muted-foreground">Grove level · {timeControls[tree.tclass] ?? tree.tclass}</dt><dd className="mt-1 text-3xl font-medium">{tree.level ?? "Unrated"}</dd><dd className="mt-1 text-xs text-muted-foreground">Unlocked up to {tree.rating ?? "—"}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Rings · rating milestones</dt><dd className="mt-1 text-3xl font-medium">{tree.rings}</dd></div>
      </dl>
      <p className="mt-5 text-sm text-muted-foreground">{tree.nextUnlock ? `Next unlock: ${tree.nextUnlock.at} rating · ${tree.nextUnlock.pointsAway} points away` : "All rating levels unlocked."}</p>
      <p className="mt-2 text-xs text-muted-foreground">Based on {tree.gamesAnalyzed} analyzed {tree.gamesAnalyzed === 1 ? "game" : "games"}.</p>
    </section>
    <section className="py-7" aria-labelledby="today-heading">
      <h2 id="today-heading" className="text-lg font-medium">Today</h2>
      {plan.length ? <ol className="mt-4 space-y-5">{plan.map((step, i) => <li key={`${step.type}-${i}`} className="flex gap-3">
        <span className="pt-0.5 text-sm text-moss" aria-hidden="true">{i + 1}.</span>
        <div className="min-w-0"><p className="break-words text-sm">{step.title}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{step.subtitle}</p></div>
      </li>)}</ol> : <p className="mt-4 text-sm text-muted-foreground">No steps due today.</p>}
    </section>
    <section className="py-7" aria-labelledby="branches-heading">
      <h2 id="branches-heading" className="text-lg font-medium">Branches <span className="text-sm font-normal text-muted-foreground">· your openings</span></h2>
      {(["w", "b"] as const).map((color) => <div key={color} className="mt-6">
        <h3 className="text-sm font-medium">Playing {color === "w" ? "White" : "Black"}</h3>
        {tree.branches[color].map((branch) => <div key={branch.id} className="mt-4 border-l border-border pl-4">
          <h4 className="break-words text-sm">{branch.name}</h4>
          <p className="mt-1 text-xs text-muted-foreground">{branch.source === "yours" ? `${branch.games} games · your opening` : "Opening library"}</p>
          {branch.locked ? <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><LockKeyhole className="size-3.5 shrink-0" aria-hidden="true" />Opens at {branch.opensAt} rating</p> : <ul className="mt-3 space-y-3">{branch.lines.map((line) => <li key={line.id} className="flex gap-2">
            <Leaf className={`mt-0.5 size-3.5 shrink-0 ${statusColors[line.status]}`} aria-hidden="true" />
            <div className="min-w-0"><p className="break-words text-xs leading-relaxed">{line.name}</p><p className={`mt-1 text-xs leading-relaxed ${statusColors[line.status]}`}>{line.known ? "Known line · ready to confirm" : statusLabels[line.status]}</p></div>
          </li>)}</ul>}
        </div>)}
      </div>)}
    </section>
    <section className="py-7" aria-labelledby="weeds-heading">
      <h2 id="weeds-heading" className="text-lg font-medium">Top weeds <span className="text-sm font-normal text-muted-foreground">· recurring mistakes</span></h2>
      {tree.weeds.length ? <ul className="mt-4 space-y-5">{tree.weeds.slice(0, 4).map((weed) => <li key={weed.tag}>
        <p className="text-sm text-rust">{weed.name} · {weed.count}</p>
        <p className="mt-1 text-xs text-muted-foreground">{weed.perGame.toFixed(2)} per analyzed game</p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{weed.tip}</p>
      </li>)}</ul> : <p className="mt-4 text-sm text-muted-foreground">{tree.gamesAnalyzed ? "No recurring mistakes found yet." : "Still reading your games."}</p>}
    </section>
    <section className="py-7" aria-labelledby="roots-heading">
      <h2 id="roots-heading" className="text-lg font-medium">Roots <span className="text-sm font-normal text-muted-foreground">· fundamentals</span></h2>
      <ul className="mt-4 space-y-4">{tree.roots.map((root) => <li key={root.key}>
        <div className="flex flex-wrap justify-between gap-2 text-sm"><span>{root.label}</span><span className={root.health === "healthy" ? "text-moss" : root.health === "needs care" ? "text-rust" : "text-muted-foreground"}>{root.health === "unknown" ? "Not read yet" : root.health}</span></div>
        <p className="mt-1 text-xs text-muted-foreground">{root.perGame.toFixed(2)} mistakes per analyzed game</p>
      </li>)}</ul>
    </section>
  </div>;
}