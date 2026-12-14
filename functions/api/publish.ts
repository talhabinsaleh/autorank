// Sends an approved article to WordPress, as a draft or published.
import { Env, activeUser, json, wp, wpCreds } from "../../server/lib";

type Post = { id: string; kind: string; title: string | null; meta: string | null; slug: string | null; content: string | null; wp_id: number | null };

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const u = await activeUser(env, request);
  if (u instanceof Response) return u;
  const b = (await request.json().catch(() => ({}))) as { id?: string; status?: "draft" | "publish" };
  const p = await env.DB.prepare("SELECT * FROM posts WHERE id = ? AND user_id = ?").bind(b.id, u.id).first<Post>();
  if (!p) return json({ ok: false, error: "Not found" }, 404);
  if (p.kind !== "new") return json({ ok: false, error: "Page updates are copied into the existing page by hand." }, 400);
  if (!p.title || !p.content) return json({ ok: false, error: "Write the article first." }, 400);
  const c = await wpCreds(env, u);
  if (!c) return json({ ok: false, error: "Connect WordPress in Settings first." }, 400);

  const status = b.status === "publish" ? "publish" : "draft";
  try {
    const body = JSON.stringify({ title: p.title, content: p.content, excerpt: p.meta || "", slug: p.slug || undefined, status });
    // update the same WordPress post if it was sent before (and still exists), otherwise create it
    let res: Record<string, unknown>;
    try {
      res = p.wp_id ? await wp(c, `posts/${p.wp_id}`, { method: "POST", body }) : await wp(c, "posts", { method: "POST", body });
    } catch (e) {
      if (!p.wp_id) throw e;
      res = await wp(c, "posts", { method: "POST", body });
    }
    const live = res.status === "publish";
    const now = new Date().toISOString();
    await env.DB.prepare(
      "UPDATE posts SET wp_id = ?, url = ?, status = ?, published_at = CASE WHEN ? THEN COALESCE(published_at, ?) ELSE published_at END, updated_at = ? WHERE id = ?",
    )
      .bind(Number(res.id), String(res.link || ""), live ? "published" : "approved", live ? 1 : 0, now, now, p.id)
      .run();
    const edit = `${c.url}/wp-admin/post.php?post=${res.id}&action=edit`;
    return json({ ok: true, status: res.status, link: res.link, edit });
  } catch (e) {
    return json({ ok: false, error: `WordPress said: ${(e as Error).message}` }, 502);
  }
};
