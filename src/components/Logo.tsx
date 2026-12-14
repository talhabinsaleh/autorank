import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-display text-2xl font-semibold tracking-tight">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-paper" aria-hidden>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 18 10 12l4 4 6-8" /><path d="M15 8h5v5" /></svg>
      </span>
      Auto<span className="italic text-brand">Rank</span>
    </Link>
  );
}
