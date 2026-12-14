import Link from "next/link";
import { site, waMe } from "@/lib/site";
import { SignInError } from "@/components/SignInError";
import { Logo } from "@/components/Logo";

const G = (
  <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
);

const steps = [
  ["Connect Search Console", "Sign in with Google. AutoRank reads your search data (read-only) and never changes your account."],
  ["See your near wins", "Searches where Google already shows you on positions 4–30, grouped into topics and sorted by the clicks you could win."],
  ["Plan the month", "Pick the ones you want. AutoRank spreads them over your calendar: new articles, or improvements to pages that almost rank."],
  ["Write, approve, publish", "Drafts are written with your own free AI key, linked to your other pages. You edit and approve, then it goes to WordPress."],
  ["Re-check after 4 weeks", "Each live article shows its position before and now. Ones that aren't moving are flagged for a rewrite."],
];

const rows = [
  ["teeth whitening cost", "Improve /teeth-whitening", "8.7", "+186"],
  ["dentist open on saturday", "New article", "14.3", "+152"],
  ["what to eat after tooth extraction", "New article", "21.9", "+121"],
  ["how long does a root canal take", "Improve /root-canal", "10.8", "+98"],
];

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <a href={site.productUrl} className="text-[15px] text-muted hover:text-ink">by {site.by}</a>
      </header>

      <main className="mx-auto max-w-6xl px-5">
        <section className="grid items-center gap-12 pb-16 pt-8 md:grid-cols-[1.1fr_1fr] md:pt-14">
          <div className="fade-up">
            <p className="font-hand text-2xl text-brand">for small teams with no time to blog</p>
            <h1 className="mt-2 font-display text-5xl font-medium leading-[1.05] tracking-tight md:text-6xl">
              Write the articles Google is <span className="hi">already half-ranking</span> you for.
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-ink-2">
              AutoRank reads your Search Console, finds the keywords sitting on page one and two, plans a content calendar, writes the drafts and publishes them to WordPress after you approve. Then it checks if they moved.
            </p>
            <SignInError />
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a href="/api/auth/google" className="inline-flex items-center gap-3 bg-ink px-6 py-3.5 font-semibold text-paper transition hover:bg-brand">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white">{G}</span> Sign in with Google
              </a>
              <Link href="/app?demo=1" className="font-semibold underline decoration-brand decoration-2 underline-offset-4">Look around the demo</Link>
            </div>
            <p className="mt-3 text-sm text-muted">{site.trialDays} days free, no card. Then {site.price}.</p>
          </div>

          <div className="border-2 border-ink bg-card p-5 shadow-[6px_6px_0_var(--color-ink)]">
            <p className="font-mono text-xs uppercase tracking-widest text-muted">Near wins · last 28 days</p>
            <table className="mt-3 w-full text-left text-[14px]">
              <thead className="text-xs text-muted"><tr><th className="pb-2">Keyword</th><th className="pb-2 text-right">Pos</th><th className="pb-2 text-right">Clicks to win</th></tr></thead>
              <tbody>
                {rows.map(([k, d, p, g]) => (
                  <tr key={k} className="border-t rule">
                    <td className="py-2 pr-2"><b>{k}</b><span className="block text-xs text-muted">{d}</span></td>
                    <td className="py-2 text-right font-mono">{p}</td>
                    <td className="py-2 text-right font-mono font-semibold text-brand">{g}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 font-hand text-lg text-muted">real searches, from your own data</p>
          </div>
        </section>

        <section className="grid gap-10 border-t rule py-14 md:grid-cols-[220px_1fr]">
          <h2 className="font-display text-3xl font-medium">How it works</h2>
          <ol className="space-y-6">
            {steps.map(([t, b], i) => (
              <li key={t} className="grid grid-cols-[36px_1fr] gap-3">
                <span className="font-display text-3xl italic text-brand">{i + 1}</span>
                <span><span className="block font-semibold">{t}</span><span className="mt-1 block leading-relaxed text-ink-2">{b}</span></span>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-6 border-t rule py-14 md:grid-cols-3">
          {[
            ["Your own AI key", "Writing uses Google Gemini with your own key, which is free for normal use. The key stays in your browser; my server never sees it."],
            ["Nothing goes live without you", "Every draft waits for your approval. Send it to WordPress as a draft, or publish straight away."],
            ["Honest articles", "The AI is told not to invent numbers, studies or quotes, and to answer the question in the first two sentences, the way Google and AI answers quote pages."],
          ].map(([t, b]) => (
            <div key={t} className="border-2 border-ink bg-card p-5">
              <p className="font-display text-xl font-medium">{t}</p>
              <p className="mt-2 leading-relaxed text-ink-2">{b}</p>
            </div>
          ))}
        </section>

        <section className="mb-16 border-2 border-ink bg-card p-8">
          <p className="font-display text-2xl font-medium">Want me to set it up with you?</p>
          <p className="mt-2 text-ink-2">Send me your site. I&apos;ll connect Search Console and WordPress with you on a call, free.</p>
          <p className="mt-1 font-hand text-xl text-brand">— Talha, who built AutoRank</p>
          <div className="mt-5 flex gap-3">
            <a href={waMe("Hi Talha, I'd like help setting up AutoRank")} className="bg-ink px-5 py-2.5 font-semibold text-paper hover:bg-brand">WhatsApp</a>
            <a href={`mailto:${site.email}?subject=AutoRank`} className="border-2 border-ink px-5 py-2 font-semibold hover:bg-paper-2">Email</a>
          </div>
        </section>
      </main>

      <footer className="border-t rule py-8 text-center font-mono text-xs text-muted">
        © 2026 <a href={site.byUrl} className="hover:text-ink">Talha Labs</a> · <Link href="/privacy" className="hover:text-ink">Privacy</Link> · <a href={`mailto:${site.email}`} className="hover:text-ink">Contact</a>
      </footer>
    </div>
  );
}
