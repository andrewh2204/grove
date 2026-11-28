// One gentle growth animation; reduced-motion users see the finished seedling.
export function SproutingSeed({ message }: { message: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-6 py-14 text-center">
      <svg viewBox="0 0 120 120" className="size-28 overflow-visible text-primary" fill="none" aria-hidden="true">
        <path d="M28 97h64" stroke="currentColor" strokeWidth="2" className="text-moss" />
        <ellipse cx="60" cy="100" rx="7" ry="5" className="fill-dry-leaf" />
        <g className="grove-sprout" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M60 96V54" />
          <path d="M60 73C39 75 28 63 28 48c19-2 32 7 32 25Z" />
          <path d="M60 59c0-20 12-34 32-34 1 19-12 34-32 34Z" />
        </g>
        <path d="m60 105-4 7m4-7 5 7" stroke="currentColor" className="text-moss" strokeWidth="1.5" />
      </svg>
      <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">{message}</p>
    </div>
  );
}