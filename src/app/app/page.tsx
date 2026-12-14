"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { site as brand, waMe } from "@/lib/site";
import { ApiError, daysAgo, fetchQueryPages, listSites, pagePositions, type Site } from "@/lib/gsc";
import { generate, getKey, setKey, testKey } from "@/lib/ai";
import { DEMO_PAGES, DEMO_ROWS, DEMO_SITE, demoDraft } from "@/lib/demo";
import {
  articlePrompt, findOpportunities, internalLinks, parseDraft, recheck, refreshPrompt, sanitizeHtml, schedule, wordCount,
  type Opportunity, type Tone,
} from "@/lib/seo";

type Settings = { site: string | null; about: string | null; perWeek: number; tone: Tone; words: number; wpUrl: string | null; wpUser: string | null; wpConnected: boolean };
type Access = { allowed: boolean; status: "trial" | "active" | "expired" | "disabled"; daysLeft: number | null };
type Me = { signedIn: boolean; user?: { email: string; name: string | null }; access?: Access; settings?: Settings };
type Post = {
  id: string; keyword: string; related: string[]; kind: "new" | "refresh"; page: string | null; planned_for: string;
  status: "planned" | "draft" | "approved" | "published" | "skipped"; title: string | null; meta: string | null; slug: string | null; content: string | null;
  wp_id: number | null; url: string | null; published_at: string | null; base_position: number | null; last_position: number | null;
};

const STATUS: Record<Post["status"], { label: string; cls: string }> = {
  planned: { label: "Planned", cls: "text-muted" },
  draft: { label: "Draft written", cls: "text-[#1d6fb8]" },
  approved: { label: "Approved", cls: "text-brand font-semibold" },
  published: { label: "Live", cls: "text-[#2f7d4f] font-semibold" },
  skipped: { label: "Skipped", cls: "text-muted line-through" },
};
const RECHECK = { waiting: "checking after 4 weeks", "no-data": "no Google data yet", top3: "top 3 ✓", moving: "moving up ↑", stuck: "not moving: rewrite?" } as const;
const fmtDay = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

async function api<T = Record<string, unknown>>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.ok === false) throw new ApiError(j.error || `Error ${res.status}`, j.error || "api", res.status);
  return j as T;
}

export default function AppPage() {
  const router = useRouter();
  const [demo, setDemo] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [tab, setTab] = useState<"opps" | "calendar" | "settings">("opps");
  const [opps, setOpps] = useState<Opportunity[] | null>(null);
  const [pages, setPages] = useState<{ page: string; clicks: number }[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Post | null>(null);

  const settings = me?.settings;
  const siteUrl = settings?.site || "";

  const loadPosts = useCallback(async (site: string) => {
    const j = await api<{ posts: Post[] }>(`/api/posts?site=${encodeURIComponent(site)}`);
    setPosts(j.posts);
    // re-check positions of live articles against Search Console
    const live = j.posts.filter((p) => p.status === "published" && p.url);
    if (live.length) {
      try {
        const pos = await pagePositions(site, daysAgo(31), daysAgo(3));
        const items = live.map((p) => ({ id: p.id, position: pos.get(p.url!) ?? null }));
        await api("/api/posts", { action: "positions", items });
        setPosts((all) => all.map((p) => ({ ...p, last_position: items.find((i) => i.id === p.id)?.position ?? p.last_position })));
      } catch {}
    }
  }, []);

  const analyse = useCallback(async (site: string) => {
    setLoading("Reading 28 days of Search Console data…");
    setError("");
    try {
      const rows = await fetchQueryPages(site, daysAgo(31), daysAgo(3));
      const byPage = new Map<string, number>();
      rows.forEach((r) => byPage.set(r.page, (byPage.get(r.page) || 0) + r.clicks));
      setPages([...byPage.entries()].map(([page, clicks]) => ({ page, clicks })));
      setOpps(findOpportunities(rows, site));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading("");
    }
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("demo")) {
      /* eslint-disable react-hooks/set-state-in-effect -- demo mode is decided once from the URL */
      setDemo(true);
      setMe({ signedIn: true, user: { email: "demo@autorank.app", name: "Demo" }, access: { allowed: true, status: "trial", daysLeft: 7 },
        settings: { site: DEMO_SITE, about: "family dental clinic", perWeek: 2, tone: "friendly", words: 1200, wpUrl: null, wpUser: null, wpConnected: false } });
      setSites([{ siteUrl: DEMO_SITE, permissionLevel: "siteOwner" }]);
      setPages(DEMO_PAGES);
      setOpps(findOpportunities(DEMO_ROWS, DEMO_SITE));
      /* eslint-enable react-hooks/set-state-in-effect */
      return;
    }
    (async () => {
      try {
        const m = await api<Me>("/api/me");
        if (!m.signedIn) return router.replace("/");
        setMe(m);
        if (!m.access?.allowed) return;
        const s = await listSites().catch((e: ApiError) => {
          if (e.code === "reconnect") window.location.href = "/api/auth/google";
          throw e;
        });
        setSites(s);
        const chosen = m.settings?.site && s.some((x) => x.siteUrl === m.settings?.site) ? m.settings.site : s[0]?.siteUrl;
        if (!chosen) return setError("Your Google account has no Search Console sites. Add your site in Search Console first.");
        if (chosen !== m.settings?.site) {
          await api("/api/settings", { site: chosen });
          setMe({ ...m, settings: { ...m.settings!, site: chosen } });
        }
        await Promise.all([analyse(chosen), loadPosts(chosen)]);
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, [router, analyse, loadPosts]);

  async function switchSite(s: string) {
    if (demo) return;
    await api("/api/settings", { site: s });
    setMe((m) => (m ? { ...m, settings: { ...m.settings!, site: s } } : m));
    setOpps(null);
    setPosts([]);
    await Promise.all([analyse(s), loadPosts(s)]);
  }

  async function addToCalendar(chosen: Opportunity[]) {
    const last = posts.map((p) => p.planned_for).sort().pop();
    const from = last && last > new Date().toISOString().slice(0, 10) ? new Date(last + "T00:00:00Z") : new Date();
    const dates = schedule(chosen.length, settings?.perWeek || 2, from);
    const items = chosen.map((o, i) => ({ keyword: o.keyword, related: o.related, kind: o.kind, page: o.page, position: o.position, planned_for: dates[i] }));
    if (demo) {
      setPosts((p) => [...p, ...items.map((i) => ({ ...i, id: Math.random().toString(36).slice(2), status: "planned" as const, title: null, meta: null, slug: null, content: null, wp_id: null, url: null, published_at: null, base_position: i.position, last_position: null }))]);
    } else {
      await api("/api/posts", { action: "plan", site: siteUrl, items });
      await loadPosts(siteUrl);
    }
    setTab("calendar");
  }

  async function savePost(p: Post, patch: Partial<Post>) {
    const next = { ...p, ...patch };
    setPosts((all) => all.map((x) => (x.id === p.id ? next : x)));
    if (!demo) await api("/api/posts", { action: "save", id: p.id, title: patch.title, meta: patch.meta, slug: patch.slug, content: patch.content, status: patch.status, planned_for: patch.planned_for });
    return next;
  }
  async function removePost(p: Post) {
    setPosts((all) => all.filter((x) => x.id !== p.id));
    setOpen(null);
    if (!demo) await api("/api/posts", { action: "delete", id: p.id });
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
  }

  if (!me) return <Centered>{error || <><span className="spin h-5 w-5 rounded-full border-2 border-brand border-t-transparent" /> Loading…</>}</Centered>;

  const a = me.access!;
  if (!a.allowed) {
    return (
      <Centered>
        <div className="max-w-md border-2 border-ink bg-card p-8 text-left">
          <p className="font-display text-3xl font-medium">{a.status === "disabled" ? "This account is paused." : "Your free week has ended."}</p>
          <p className="mt-3 text-ink-2">Your calendar and drafts are kept. AutoRank is {brand.price}. Message me and I&apos;ll switch your account on the same day.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href={waMe(`Hi Talha, I'd like to keep AutoRank (${brand.price}) for ${me.user?.email}`)} className="bg-ink px-5 py-3 font-semibold text-paper hover:bg-brand">Message me on WhatsApp</a>
            <button onClick={logout} className="px-2 text-muted underline">Sign out</button>
          </div>
        </div>
      </Centered>
    );
  }

  const planned = new Set(posts.map((p) => p.keyword));

  return (
    <div className="min-h-screen">
      <header className="border-b rule">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <Logo />
          <div className="flex items-center gap-5 text-[15px] text-muted">
            {sites.length > 0 && (
              <select value={siteUrl} onChange={(e) => switchSite(e.target.value)} className="max-w-[260px] border-b-2 border-line bg-transparent py-1 text-ink outline-none focus:border-ink">
                {sites.map((s) => <option key={s.siteUrl} value={s.siteUrl}>{s.siteUrl.replace(/^sc-domain:/, "").replace(/^https?:\/\//, "")}</option>)}
              </select>
            )}
            <span className="hidden md:inline">{me.user?.email}</span>
            {demo ? <Link href="/" className="hover:text-ink">Exit demo</Link> : <button onClick={logout} className="hover:text-ink">Sign out</button>}
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-6 px-5">
          {([["opps", "Opportunities"], ["calendar", `Calendar${posts.length ? ` (${posts.filter((p) => p.status !== "skipped").length})` : ""}`], ["settings", "Settings"]] as const).map(([t, l]) => (
            <button key={t} onClick={() => setTab(t)} className={`border-b-2 pb-3 text-[15px] ${tab === t ? "border-ink font-semibold" : "border-transparent text-muted hover:text-ink"}`}>{l}</button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8">
        {demo && (
          <p className="mb-6 border-l-4 border-brand bg-card px-4 py-3 text-[15px]">
            <b>Demo</b> with a made-up dental clinic. Add keywords to the calendar and press Write to see the flow. <a href="/api/auth/google" className="font-semibold underline">Sign in with Google</a> to use your own Search Console.
          </p>
        )}
        {a.status === "trial" && !demo && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-2 border-ink bg-card px-4 py-3 text-[15px]">
            <span>Free trial: <b>{a.daysLeft} {a.daysLeft === 1 ? "day" : "days"} left</b>.</span>
            <a href={waMe(`Hi Talha, I'd like to keep AutoRank (${brand.price}) for ${me.user?.email}`)} className="font-semibold underline decoration-brand decoration-2 underline-offset-4">Keep it for {brand.price} →</a>
          </div>
        )}
        {error && <p className="mb-6 border-l-4 border-marker bg-card px-4 py-3 text-[15px]">{error}</p>}
        {!getKey() && !demo && tab !== "settings" && (
          <p className="mb-6 border-l-4 border-hi bg-card px-4 py-3 text-[15px]">
            One step left before writing: <button onClick={() => setTab("settings")} className="font-semibold underline">add your free Gemini key</button> (2 minutes).
          </p>
        )}

        {tab === "opps" && (
          <Opportunities opps={opps} loading={loading} planned={planned} onAdd={addToCalendar} onRefresh={() => analyse(siteUrl)} demo={demo} />
        )}
        {tab === "calendar" && <Calendar posts={posts} onOpen={setOpen} onFind={() => setTab("opps")} />}
        {tab === "settings" && settings && <SettingsTab demo={demo} settings={settings} onSaved={(s) => setMe({ ...me, settings: { ...settings, ...s } })} />}
      </main>

      {open && settings && (
        <Editor
          key={open.id}
          post={open}
          demo={demo}
          settings={settings}
          links={internalLinks(open.keyword, pages, open.page)}
          onSave={async (patch) => setOpen(await savePost(open, patch))}
          onDelete={() => removePost(open)}
          onClose={() => setOpen(null)}
          onPublished={async () => {
            setOpen(null);
            if (!demo) await loadPosts(siteUrl);
          }}
          onDemoPublish={(status) => {
            const p = { ...open, status: status === "publish" ? "published" as const : "approved" as const, published_at: status === "publish" ? new Date().toISOString() : null, url: status === "publish" ? DEMO_SITE + "blog/" + (open.slug || "post") : null };
            setPosts((all) => all.map((x) => (x.id === open.id ? p : x)));
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center gap-3 px-5 text-muted">{children}</div>;
}

/* ---------------- Opportunities ---------------- */
function Opportunities({ opps, loading, planned, onAdd, onRefresh, demo }: {
  opps: Opportunity[] | null; loading: string; planned: Set<string>; onAdd: (o: Opportunity[]) => Promise<void>; onRefresh: () => void; demo: boolean;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<"all" | "new" | "refresh">("all");
  const shown = useMemo(() => (opps || []).filter((o) => kind === "all" || o.kind === kind), [opps, kind]);
  const totalGain = shown.reduce((a, o) => a + o.gain, 0);

  if (loading) return <p className="flex items-center gap-3 py-16 text-muted"><span className="spin h-5 w-5 rounded-full border-2 border-brand border-t-transparent" />{loading}</p>;
  if (!opps) return null;
  const toggle = (k: string) => setPicked((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-medium">Near wins</h1>
          <p className="mt-2 max-w-2xl text-ink-2">
            Searches where Google already shows you on positions 4–30. A good article or a better page can move them to the top 3: about <b>{totalGain.toLocaleString()} more clicks a month</b> in total.
          </p>
        </div>
        {!demo && <button onClick={onRefresh} className="text-sm text-muted underline hover:text-ink">Re-read Search Console</button>}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {([["all", "All"], ["new", "New articles"], ["refresh", "Improve a page"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setKind(k)} className={`px-3.5 py-1.5 text-[15px] ${kind === k ? "bg-ink text-paper" : "border border-line hover:border-ink"}`}>{l}</button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setPicked(new Set(shown.filter((o) => !planned.has(o.keyword)).slice(0, 8).map((o) => o.keyword)))} className="text-sm underline">Pick the best 8</button>
          <button
            disabled={!picked.size || busy}
            onClick={async () => { setBusy(true); await onAdd(opps.filter((o) => picked.has(o.keyword))); setPicked(new Set()); setBusy(false); }}
            className="bg-ink px-4 py-2 font-semibold text-paper hover:bg-brand disabled:opacity-40"
          >
            {busy ? "Adding…" : `Add ${picked.size || ""} to calendar`}
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto border-2 border-ink bg-card">
        <table className="w-full min-w-[860px] text-left text-[15px]">
          <thead className="border-b-2 border-ink font-mono text-xs uppercase tracking-wider text-muted">
            <tr><th className="w-10 p-3" /><th>Keyword</th><th>Do</th><th className="text-right">Position</th><th className="text-right">Shown / month</th><th className="pr-3 text-right">Possible clicks</th></tr>
          </thead>
          <tbody>
            {shown.map((o) => {
              const inCal = planned.has(o.keyword);
              return (
                <tr key={o.keyword} onClick={() => !inCal && toggle(o.keyword)} className={`border-b rule align-top last:border-0 ${inCal ? "opacity-50" : "cursor-pointer hover:bg-paper-2/60"}`}>
                  <td className="p-3"><input type="checkbox" readOnly disabled={inCal} checked={inCal || picked.has(o.keyword)} className="h-4 w-4 accent-[#d9601a]" /></td>
                  <td className="py-3 pr-3">
                    <b>{o.keyword}</b>{o.question && <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-brand">question</span>}
                    {o.related.length > 0 && <span className="mt-0.5 block text-sm text-muted">+ {o.related.slice(0, 3).join(" · ")}{o.related.length > 3 ? ` · ${o.related.length - 3} more` : ""}</span>}
                  </td>
                  <td className="py-3 pr-3 text-sm">
                    {o.kind === "new" ? "New article" : <>Improve <span className="text-muted">{o.page?.replace(/^https?:\/\/[^/]+/, "") || "/"}</span></>}
                    {inCal && <span className="block text-brand">in calendar</span>}
                  </td>
                  <td className="py-3 pr-3 text-right font-mono">{o.position.toFixed(1)}</td>
                  <td className="py-3 pr-3 text-right font-mono">{o.impressions.toLocaleString()}</td>
                  <td className="py-3 pr-3 text-right font-mono font-semibold">+{o.gain.toLocaleString()}</td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr><td colSpan={6} className="p-10 text-center text-muted">No near wins yet. This usually means the site is new or gets little search traffic. Check back in a few weeks.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted">Last 28 days, Search Console. Brand searches and keywords already in the top 3 are left out. Possible clicks = if it reached position 3.</p>
    </>
  );
}

/* ---------------- Calendar ---------------- */
function Calendar({ posts, onOpen, onFind }: { posts: Post[]; onOpen: (p: Post) => void; onFind: () => void }) {
  const weeks = useMemo(() => {
    const m = new Map<string, Post[]>();
    for (const p of posts) {
      const d = new Date(p.planned_for + "T00:00:00Z");
      d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      const k = d.toISOString().slice(0, 10);
      m.set(k, [...(m.get(k) || []), p]);
    }
    return [...m.entries()].sort();
  }, [posts]);

  if (!posts.length)
    return (
      <div className="border-2 border-dashed border-line p-12 text-center">
        <p className="font-display text-2xl">Your calendar is empty.</p>
        <p className="mt-2 text-muted">Pick keywords from your near wins and AutoRank spreads them over the coming weeks.</p>
        <button onClick={onFind} className="mt-5 bg-ink px-5 py-2.5 font-semibold text-paper hover:bg-brand">See near wins</button>
      </div>
    );

  const count = (s: Post["status"]) => posts.filter((p) => p.status === s).length;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-4">
        {([["Planned", count("planned")], ["Drafts to review", count("draft")], ["Approved", count("approved")], ["Live", count("published")]] as const).map(([l, v]) => (
          <div key={l} className="border-2 border-ink bg-card p-4"><p className="text-sm text-muted">{l}</p><p className="font-display text-3xl font-medium">{v}</p></div>
        ))}
      </div>
      <div className="mt-8 space-y-8">
        {weeks.map(([week, list]) => (
          <section key={week}>
            <h2 className="font-mono text-xs uppercase tracking-widest text-muted">Week of {fmtDay(week)}</h2>
            <ul className="mt-2 border-2 border-ink bg-card">
              {list.map((p) => {
                const rc = recheck(p);
                return (
                  <li key={p.id} className="border-b rule last:border-0">
                    <button onClick={() => onOpen(p)} className="grid w-full grid-cols-[90px_1fr_auto] items-center gap-4 p-3 text-left hover:bg-paper-2/60 md:grid-cols-[110px_1fr_170px_150px_80px]">
                      <span className="text-sm text-muted">{fmtDay(p.planned_for)}</span>
                      <span>
                        <b>{p.title || p.keyword}</b>
                        <span className="block text-sm text-muted">{p.kind === "new" ? "New article" : `Improve ${p.page?.replace(/^https?:\/\/[^/]+/, "") || "page"}`}{p.title ? ` · ${p.keyword}` : ""}</span>
                      </span>
                      <span className={`hidden text-sm md:block ${STATUS[p.status].cls}`}>{STATUS[p.status].label}</span>
                      <span className="hidden text-sm text-muted md:block">
                        {p.base_position != null && <>pos {p.base_position.toFixed(0)}{p.last_position != null && <> → <b className="text-ink">{p.last_position.toFixed(0)}</b></>}</>}
                        {rc && <span className={`block ${rc.state === "stuck" ? "text-marker" : rc.state === "top3" || rc.state === "moving" ? "text-[#2f7d4f]" : ""}`}>{RECHECK[rc.state]}</span>}
                      </span>
                      <span className="text-right text-sm font-semibold underline">{p.status === "planned" ? "Write" : "Open"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

/* ---------------- Editor ---------------- */
function Editor({ post, demo, settings, links, onSave, onDelete, onClose, onPublished, onDemoPublish }: {
  post: Post; demo: boolean; settings: Settings; links: string[];
  onSave: (patch: Partial<Post>) => Promise<void>; onDelete: () => void; onClose: () => void; onPublished: () => void; onDemoPublish: (s: "draft" | "publish") => void;
}) {
  const [title, setTitle] = useState(post.title || "");
  const [meta, setMeta] = useState(post.meta || "");
  const [slug, setSlug] = useState(post.slug || "");
  const [html, setHtml] = useState(post.content || "");
  const [raw, setRaw] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string; link?: string } | null>(null);
  const dirty = title !== (post.title || "") || meta !== (post.meta || "") || slug !== (post.slug || "") || html !== (post.content || "");
  const isNew = post.kind === "new";

  async function write() {
    setBusy("Writing… this takes 20–60 seconds");
    setMsg(null);
    try {
      let d;
      if (demo) {
        await new Promise((r) => setTimeout(r, 1200));
        d = demoDraft(post.keyword);
      } else {
        const prompt = isNew
          ? articlePrompt({ keyword: post.keyword, related: post.related, site: settings.site || "", links, tone: settings.tone, words: settings.words, about: settings.about || undefined })
          : refreshPrompt({ page: post.page || "", keyword: post.keyword, related: post.related, position: post.base_position || 0, links, tone: settings.tone });
        d = parseDraft(await generate(prompt));
      }
      setTitle(d.title);
      setMeta(d.meta);
      setSlug(d.slug);
      setHtml(d.html);
      await onSave({ title: d.title, meta: d.meta, slug: d.slug, content: d.html, status: "draft" });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy("");
    }
  }

  async function save(status?: Post["status"]) {
    setBusy("Saving…");
    await onSave({ title, meta, slug, content: sanitizeHtml(html), ...(status ? { status } : {}) });
    setBusy("");
    setMsg({ ok: true, text: status === "approved" ? "Approved." : "Saved." });
  }

  async function publish(status: "draft" | "publish") {
    if (demo) return onDemoPublish(status);
    setBusy(status === "publish" ? "Publishing…" : "Sending to WordPress…");
    setMsg(null);
    try {
      if (dirty) await onSave({ title, meta, slug, content: sanitizeHtml(html) });
      const r = await api<{ status: string; link: string; edit: string }>("/api/publish", { id: post.id, status });
      setMsg({ ok: true, text: r.status === "publish" ? "It's live." : "Saved as a draft in WordPress.", link: r.status === "publish" ? r.link : r.edit });
      setTimeout(onPublished, 2500);
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/40" onClick={onClose}>
      <div className="h-full w-full max-w-4xl overflow-y-auto bg-paper shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b rule bg-paper px-6 py-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-muted">{isNew ? "New article" : "Improve a page"} · {fmtDay(post.planned_for)} · <span className={STATUS[post.status].cls}>{STATUS[post.status].label}</span></p>
            <p className="font-display text-2xl font-medium">{post.keyword}</p>
          </div>
          <button onClick={onClose} className="text-2xl text-muted hover:text-ink" aria-label="Close">×</button>
        </div>

        <div className="grid gap-8 px-6 py-6 md:grid-cols-[1fr_240px]">
          <div>
            {!html ? (
              <div className="border-2 border-dashed border-line p-10 text-center">
                <p className="text-ink-2">{isNew ? "AutoRank will write a full article for this keyword, covering the related searches and linking to your pages." : "AutoRank will write new sections and an FAQ to add to the page that already ranks, plus a better title and description."}</p>
                <button onClick={write} disabled={!!busy} className="mt-5 bg-ink px-6 py-3 font-semibold text-paper hover:bg-brand disabled:opacity-60">{busy || (isNew ? "Write the article" : "Write the improvements")}</button>
                {msg && !msg.ok && <p className="mt-4 text-marker">{msg.text}</p>}
              </div>
            ) : (
              <>
                <label className="grid gap-1 text-sm font-medium">{isNew ? "Title" : "Suggested title tag"}
                  <input value={title} onChange={(e) => setTitle(e.target.value)} className="border-0 border-b-2 border-line bg-transparent py-1.5 font-display text-2xl outline-none focus:border-ink" />
                </label>
                <label className="mt-4 grid gap-1 text-sm font-medium">Meta description <span className="font-normal text-muted">{meta.length}/155</span>
                  <input value={meta} onChange={(e) => setMeta(e.target.value)} className="border-0 border-b-2 border-line bg-transparent py-1.5 outline-none focus:border-ink" />
                </label>
                {isNew && (
                  <label className="mt-4 grid gap-1 text-sm font-medium">URL slug
                    <input value={slug} onChange={(e) => setSlug(e.target.value)} className="border-0 border-b-2 border-line bg-transparent py-1.5 font-mono text-sm outline-none focus:border-ink" />
                  </label>
                )}
                <div className="mt-6 flex items-center justify-between">
                  <span className="text-sm text-muted">{wordCount(html).toLocaleString()} words</span>
                  <button onClick={() => setRaw(!raw)} className="text-sm underline">{raw ? "Preview" : "Edit HTML"}</button>
                </div>
                {raw ? (
                  <textarea value={html} onChange={(e) => setHtml(e.target.value)} rows={28} className="mt-2 w-full border-2 border-ink bg-white p-3 font-mono text-[13px] outline-none" />
                ) : (
                  <article className="article mt-2 border-2 border-ink bg-white p-6" dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />
                )}
              </>
            )}
          </div>

          <aside className="space-y-6 text-[15px]">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-muted">Covers</p>
              <ul className="mt-2 space-y-1">
                <li><b>{post.keyword}</b></li>
                {post.related.map((r) => <li key={r} className="text-ink-2">{r}</li>)}
              </ul>
              {post.base_position != null && <p className="mt-2 text-sm text-muted">Position when planned: {post.base_position.toFixed(1)}</p>}
            </div>
            {links.length > 0 && (
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-muted">Links to your pages</p>
                <ul className="mt-2 space-y-1 text-sm">{links.map((l) => <li key={l} className="truncate text-ink-2">{l.replace(/^https?:\/\/[^/]+/, "")}</li>)}</ul>
              </div>
            )}

            {html && (
              <div className="space-y-2">
                {msg && (
                  <p className={`border-l-4 bg-card px-3 py-2 text-sm ${msg.ok ? "border-[#2f7d4f]" : "border-marker"}`}>
                    {msg.text} {msg.link && <a href={msg.link} target="_blank" rel="noreferrer" className="font-semibold underline">Open ↗</a>}
                  </p>
                )}
                {busy && <p className="text-sm text-muted">{busy}</p>}
                {isNew ? (
                  <>
                    {post.status !== "approved" && post.status !== "published" && (
                      <button disabled={!!busy} onClick={() => save("approved")} className="w-full bg-brand px-4 py-2.5 font-semibold text-paper hover:brightness-95 disabled:opacity-50">Approve</button>
                    )}
                    {(post.status === "approved" || post.status === "published") && (settings.wpConnected || demo) && (
                      <>
                        <button disabled={!!busy} onClick={() => publish("publish")} className="w-full bg-ink px-4 py-2.5 font-semibold text-paper hover:bg-brand disabled:opacity-50">{post.status === "published" ? "Update on WordPress" : "Publish to WordPress"}</button>
                        {post.status !== "published" && <button disabled={!!busy} onClick={() => publish("draft")} className="w-full border-2 border-ink px-4 py-2 font-semibold hover:bg-card disabled:opacity-50">Send as WordPress draft</button>}
                      </>
                    )}
                    {(post.status === "approved" || post.status === "published") && !settings.wpConnected && !demo && <p className="text-sm text-muted">Connect WordPress in Settings to publish from here, or copy the HTML below.</p>}
                  </>
                ) : (
                  <>
                    <p className="text-sm text-muted">Add these sections to the page in your site editor, and update its title and description.</p>
                    {post.page && <a href={post.page} target="_blank" rel="noreferrer" className="block border-2 border-ink px-4 py-2 text-center font-semibold hover:bg-card">Open the page ↗</a>}
                    {post.status !== "published" && <button disabled={!!busy} onClick={() => save("approved")} className="w-full bg-brand px-4 py-2.5 font-semibold text-paper disabled:opacity-50">Mark as done</button>}
                  </>
                )}
                <button onClick={() => { navigator.clipboard.writeText(sanitizeHtml(html)); setMsg({ ok: true, text: "HTML copied." }); }} className="w-full border border-line px-4 py-2 text-sm hover:border-ink">Copy HTML</button>
                {dirty && <button disabled={!!busy} onClick={() => save()} className="w-full border border-line px-4 py-2 text-sm hover:border-ink">Save changes</button>}
                <button disabled={!!busy} onClick={write} className="w-full px-4 py-2 text-sm text-muted underline hover:text-ink">Write it again</button>
              </div>
            )}
            <div className="border-t rule pt-4 text-sm">
              {post.status !== "skipped" && post.status !== "published" && <button onClick={() => onSave({ status: "skipped" })} className="block text-muted underline hover:text-ink">Skip this one</button>}
              <button onClick={onDelete} className="mt-2 block text-muted underline hover:text-marker">Remove from calendar</button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Settings ---------------- */
function SettingsTab({ demo, settings, onSaved }: { demo: boolean; settings: Settings; onSaved: (s: Partial<Settings>) => void }) {
  const [f, setF] = useState({ about: settings.about || "", perWeek: settings.perWeek, tone: settings.tone, words: settings.words });
  const [key, setK] = useState(getKey());
  const [keyMsg, setKeyMsg] = useState("");
  const [wp, setWp] = useState({ url: settings.wpUrl || "", user: settings.wpUser || "", pass: "" });
  const [wpMsg, setWpMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const input = "w-full border-0 border-b-2 border-line bg-transparent px-0 py-2 outline-none focus:border-ink";

  async function saveWriting(e: React.FormEvent) {
    e.preventDefault();
    if (!demo) await api("/api/settings", f);
    onSaved({ ...f, about: f.about || null });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }
  async function saveKey() {
    setKeyMsg("Checking…");
    try {
      const model = await testKey(key.trim());
      setKey(key.trim());
      setKeyMsg(`Works. AutoRank will write with ${model}.`);
    } catch (e) {
      setKeyMsg((e as Error).message);
    }
  }
  async function connectWp(e: React.FormEvent) {
    e.preventDefault();
    if (demo) return setWpMsg({ ok: false, text: "Sign in to connect your own WordPress." });
    setWpMsg({ ok: true, text: "Connecting…" });
    try {
      await api("/api/settings", { wpUrl: wp.url, wpUser: wp.user, wpPass: wp.pass });
      onSaved({ wpUrl: wp.url, wpUser: wp.user, wpConnected: true });
      setWp({ ...wp, pass: "" });
      setWpMsg({ ok: true, text: "Connected. You can publish from the calendar now." });
    } catch (err) {
      setWpMsg({ ok: false, text: (err as Error).message });
    }
  }

  return (
    <div className="grid gap-12 md:grid-cols-2">
      <form onSubmit={saveWriting} className="space-y-5">
        <h2 className="font-display text-2xl font-medium">Writing</h2>
        <label className="grid gap-1 text-sm font-medium">What does the business do? <span className="font-normal text-muted">One line, helps the AI write for your readers.</span>
          <input className={input} value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} placeholder="e.g. family dental clinic in Leeds" />
        </label>
        <div className="grid grid-cols-3 gap-4">
          <label className="grid gap-1 text-sm font-medium">Posts a week
            <select className={input} value={f.perWeek} onChange={(e) => setF({ ...f, perWeek: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select>
          </label>
          <label className="grid gap-1 text-sm font-medium">Tone
            <select className={input} value={f.tone} onChange={(e) => setF({ ...f, tone: e.target.value as Tone })}><option value="friendly">Friendly</option><option value="expert">Expert</option><option value="simple">Very simple</option></select>
          </label>
          <label className="grid gap-1 text-sm font-medium">Length
            <select className={input} value={f.words} onChange={(e) => setF({ ...f, words: Number(e.target.value) })}>{[800, 1200, 1600, 2000].map((n) => <option key={n} value={n}>{n} words</option>)}</select>
          </label>
        </div>
        <button className="bg-ink px-5 py-2.5 font-semibold text-paper hover:bg-brand">{saved ? "Saved ✓" : "Save"}</button>

        <div className="border-t rule pt-8">
          <h2 className="font-display text-2xl font-medium">Your AI key</h2>
          <p className="mt-2 text-[15px] text-ink-2">
            AutoRank writes with Google Gemini using <b>your own key</b>. It&apos;s free for normal use, and it stays in this browser: it goes straight to Google and never to my server.
          </p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-semibold text-ink underline">aistudio.google.com/apikey</a> and sign in with Google.</li>
            <li>Press <b>Create API key</b> and copy it.</li>
            <li>Paste it here.</li>
          </ol>
          <div className="mt-4 flex gap-2">
            <input type="password" value={key} onChange={(e) => setK(e.target.value)} placeholder="AIza…" className={input} disabled={demo} />
            <button type="button" disabled={demo || !key.trim()} onClick={saveKey} className="bg-ink px-4 font-semibold text-paper hover:bg-brand disabled:opacity-40">Save</button>
          </div>
          {keyMsg && <p className="mt-2 text-sm">{keyMsg}</p>}
          {getKey() && <button type="button" onClick={() => { setKey(""); setK(""); setKeyMsg("Key removed from this browser."); }} className="mt-2 text-sm text-muted underline">Remove key</button>}
        </div>
      </form>

      <div>
        <form onSubmit={connectWp} className="space-y-5">
          <h2 className="font-display text-2xl font-medium">Publish to WordPress</h2>
          {settings.wpConnected ? (
            <p className="border-l-4 border-[#2f7d4f] bg-card px-4 py-3 text-[15px]">Connected to <b>{settings.wpUrl}</b> as {settings.wpUser}.</p>
          ) : (
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
              <li>In WordPress go to <b>Users → Profile</b>.</li>
              <li>Under <b>Application Passwords</b>, type “AutoRank” and press <b>Add New Application Password</b>.</li>
              <li>Copy the password it shows and paste it below. You can revoke it there at any time.</li>
            </ol>
          )}
          <label className="grid gap-1 text-sm font-medium">Site address<input className={input} value={wp.url} onChange={(e) => setWp({ ...wp, url: e.target.value })} placeholder="https://yoursite.com" /></label>
          <label className="grid gap-1 text-sm font-medium">WordPress username<input className={input} value={wp.user} onChange={(e) => setWp({ ...wp, user: e.target.value })} /></label>
          <label className="grid gap-1 text-sm font-medium">Application password<input type="password" className={input} value={wp.pass} onChange={(e) => setWp({ ...wp, pass: e.target.value })} placeholder={settings.wpConnected ? "•••• saved, paste a new one to change" : "xxxx xxxx xxxx xxxx xxxx xxxx"} /></label>
          {wpMsg && <p className={`border-l-4 bg-card px-3 py-2 text-sm ${wpMsg.ok ? "border-[#2f7d4f]" : "border-marker"}`}>{wpMsg.text}</p>}
          <div className="flex items-center gap-4">
            <button className="bg-ink px-5 py-2.5 font-semibold text-paper hover:bg-brand">{settings.wpConnected ? "Update connection" : "Connect WordPress"}</button>
            {settings.wpConnected && !demo && (
              <button type="button" onClick={async () => { await api("/api/settings", { wpDisconnect: true }); onSaved({ wpConnected: false, wpUrl: null, wpUser: null }); setWpMsg(null); }} className="text-sm text-muted underline">Disconnect</button>
            )}
          </div>
        </form>
        <p className="mt-8 border-t rule pt-6 text-sm text-muted">
          <b className="text-ink">Webflow</b> publishing is coming next. Until then, use “Copy HTML” in any article and paste it into Webflow or any site builder.
        </p>
      </div>
    </div>
  );
}
