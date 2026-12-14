// The content calendar. GET lists posts for the chosen site; POST changes them.
import { Env, activeUser, json, randomId } from "../../server/lib";

type Planned = { keyword: string; related: string[]; kind: "new" | "refresh"; page: string | null; position: number; planned_for: string };
type Body =
  | { action: "plan"; site: string; items: Planned[] }
  | { action: "save"; id: string; title?: string; meta?: string; slug?: string; content?: string; status?: string; planned_for?: string }
  | { action: "positions"; items: { id: string; position: number | null }[] }
  | { action: "delete"; id: string };

const STATUSES = ["planned", "draft", "approved", "published", "skipped"];

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const u = await activeUser(env, request);
  if (u instanceof Response) return u;
  const site = new URL(request.url).searchParams.get("site") || u.site || "";
  const { results } = await env.DB.prepare("SELECT * FROM posts WHERE user_id = ? AND site = ? ORDER BY planned_for, created_at LIMIT 500").bind(u.id, site).all();
  return json({ ok: true, posts: results.map((p) => ({ ...p, related: JSON.parse(String(p.related || "[]")) })) });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const u = await activeUser(env, request);
  if (u instanceof Response) return u;
  const b = (await request.json().catch(() => ({}))) as Body;
  const now = new Date().toISOString();

  if (b.action === "plan") {
    const items = (b.items || []).slice(0, 60);
    const site = String(b.site || "").slice(0, 300);
    if (!site || !items.length) return json({ ok: false, error: "Nothing to plan." }, 400);
    const stmt = env.DB.prepare(
      `INSERT INTO posts (id, user_id, site, keyword, related, kind, page, planned_for, base_position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, site, keyword) DO NOTHING`,
    );
    await env.DB.batch(
      items.map((i) =>
        stmt.bind(randomId(12), u.id, site, String(i.keyword).slice(0, 200), JSON.stringify((i.related || []).slice(0, 10)), i.kind === "refresh" ? "refresh" : "new",
          i.page ? String(i.page).slice(0, 500) : null, /^\d{4}-\d{2}-\d{2}$/.test(i.planned_for) ? i.planned_for : now.slice(0, 10), Number(i.position) || null),
      ),
    );
    return json({ ok: true });
  }

  if (b.action === "save") {
    const p = await env.DB.prepare("SELECT id, status FROM posts WHERE id = ? AND user_id = ?").bind(b.id, u.id).first<{ id: string; status: string }>();
    if (!p) return json({ ok: false, error: "Not found" }, 404);
    const status = b.status && STATUSES.includes(b.status) && b.status !== "published" ? b.status : p.status;
    await env.DB.prepare(
      `UPDATE posts SET title = COALESCE(?, title), meta = COALESCE(?, meta), slug = COALESCE(?, slug), content = COALESCE(?, content),
       planned_for = COALESCE(?, planned_for), status = ?, updated_at = ? WHERE id = ?`,
    )
      .bind(b.title?.slice(0, 200) ?? null, b.meta?.slice(0, 300) ?? null, b.slug?.slice(0, 100) ?? null, b.content?.slice(0, 200000) ?? null,
        b.planned_for && /^\d{4}-\d{2}-\d{2}$/.test(b.planned_for) ? b.planned_for : null, status, now, p.id)
      .run();
    return json({ ok: true });
  }

  if (b.action === "positions") {
    const stmt = env.DB.prepare("UPDATE posts SET last_position = ?, checked_at = ? WHERE id = ? AND user_id = ?");
    const items = (b.items || []).slice(0, 500);
    if (items.length) await env.DB.batch(items.map((i) => stmt.bind(i.position == null ? null : Number(i.position), now, i.id, u.id)));
    return json({ ok: true });
  }

  if (b.action === "delete") {
    await env.DB.prepare("DELETE FROM posts WHERE id = ? AND user_id = ?").bind(b.id, u.id).run();
    return json({ ok: true });
  }
  return json({ ok: false, error: "Unknown action" }, 400);
};
