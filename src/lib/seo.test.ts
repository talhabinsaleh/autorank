import { describe, expect, it } from "vitest";
import { articlePrompt, brandWords, ctrAt, findOpportunities, internalLinks, isQuestion, parseDraft, recheck, sanitizeHtml, schedule, similarity, slugify, type QueryPage } from "./seo";

const S = "https://www.brightsmile-dental.com/";
const r = (query: string, page: string, impressions: number, position: number, clicks = 0): QueryPage => ({ query, page, impressions, position, clicks });

describe("ctrAt", () => {
  it("falls with position", () => {
    expect(ctrAt(1)).toBeGreaterThan(ctrAt(3));
    expect(ctrAt(3)).toBeGreaterThan(ctrAt(9.5));
    expect(ctrAt(25)).toBeGreaterThan(0);
  });
});

describe("findOpportunities", () => {
  const rows = [
    r("teeth whitening cost", `${S}teeth-whitening`, 900, 9),
    r("how much does teeth whitening cost", `${S}teeth-whitening`, 300, 11),
    r("dentist open saturday", S, 400, 14),
    r("brightsmile dental", S, 2000, 1.2, 800),
    r("invisalign vs braces", `${S}blog/aligners`, 200, 22),
    r("emergency dentist", `${S}emergency`, 600, 2, 120),
    r("tiny query", `${S}x`, 3, 8),
  ];
  const o = findOpportunities(rows, S);

  it("skips brand, top-3 and tiny queries", () => {
    const all = o.flatMap((x) => [x.keyword, ...x.related]);
    expect(all).not.toContain("brightsmile dental");
    expect(all).not.toContain("emergency dentist");
    expect(all).not.toContain("tiny query");
  });
  it("groups similar queries into one article", () => {
    const tw = o.find((x) => x.keyword === "teeth whitening cost")!;
    expect(tw.related).toContain("how much does teeth whitening cost");
    expect(tw.impressions).toBe(1200);
  });
  it("refreshes a ranking inner page, writes new posts for home-page or deep results", () => {
    expect(o.find((x) => x.keyword === "teeth whitening cost")!.kind).toBe("refresh");
    expect(o.find((x) => x.keyword === "dentist open saturday")!.kind).toBe("new");
    expect(o.find((x) => x.keyword === "invisalign vs braces")!.kind).toBe("new");
  });
  it("flags questions and sorts by gain", () => {
    expect(o.find((x) => x.keyword === "invisalign vs braces")!.question).toBe(true);
    for (let i = 1; i < o.length; i++) expect(o[i - 1].gain).toBeGreaterThanOrEqual(o[i].gain);
  });
});

describe("helpers", () => {
  it("brand words from site url", () => {
    expect(brandWords("sc-domain:brightsmile-dental.com")).toContain("brightsmile");
  });
  it("questions", () => {
    expect(isQuestion("how to clean aligners")).toBe(true);
    expect(isQuestion("aligner cleaning")).toBe(false);
  });
  it("similarity", () => {
    expect(similarity("teeth whitening cost", "cost of teeth whitening")).toBe(1);
    expect(similarity("teeth whitening", "dental implants")).toBe(0);
  });
  it("schedule puts posts on the chosen weekdays, starting tomorrow", () => {
    const d = schedule(4, 2, new Date("2026-12-14T10:00:00Z")); // Monday
    expect(d).toEqual(["2026-12-17", "2026-12-21", "2026-12-24", "2026-12-28"]); // Thu, Mon, Thu, Mon
  });
  it("internal links prefer related pages and skip home + self", () => {
    const pages = [{ page: S, clicks: 900 }, { page: `${S}teeth-whitening`, clicks: 50 }, { page: `${S}pricing`, clicks: 300 }, { page: `${S}whitening-strips-guide`, clicks: 5 }];
    const l = internalLinks("teeth whitening at home", pages, `${S}teeth-whitening`, 2);
    expect(l[0]).toBe(`${S}whitening-strips-guide`);
    expect(l).not.toContain(S);
    expect(l).not.toContain(`${S}teeth-whitening`);
  });
  it("prompt carries keyword, related and links", () => {
    const p = articlePrompt({ keyword: "kw", related: ["a b"], site: S, links: [`${S}p`], tone: "simple", words: 1200 });
    expect(p).toContain('"kw"');
    expect(p).toContain('"a b"');
    expect(p).toContain(`${S}p`);
    expect(p).toContain("JSON only");
  });
});

describe("parseDraft + sanitize", () => {
  it("reads fenced JSON and cleans the html", () => {
    const d = parseDraft('```json\n{"title":"Teeth Whitening Cost","meta":"m","slug":"","html":"<h1>x</h1><p onclick=\\"x()\\">Hi</p><script>bad()</script><a href=\\"javascript:alert(1)\\">l</a>"}\n```');
    expect(d.slug).toBe("teeth-whitening-cost");
    expect(d.html).toBe('<h2>x</h2><p>Hi</p><a href="#">l</a>');
  });
  it("throws on non-JSON", () => {
    expect(() => parseDraft("sorry")).toThrow();
  });
  it("slugify strips accents", () => {
    expect(slugify("Café à Paris!")).toBe("cafe-a-paris");
  });
  it("sanitize removes iframes", () => {
    expect(sanitizeHtml('<p>a</p><iframe src="x"></iframe>')).toBe("<p>a</p>");
  });
});

describe("recheck", () => {
  const now = new Date("2026-12-31T00:00:00Z");
  it("waits, then judges", () => {
    expect(recheck({ published_at: null, base_position: 12, last_position: null }, now)).toBeNull();
    expect(recheck({ published_at: "2026-12-20T00:00:00Z", base_position: 12, last_position: 11 }, now)!.state).toBe("waiting");
    expect(recheck({ published_at: "2026-11-20T00:00:00Z", base_position: 12, last_position: 11 }, now)!.state).toBe("stuck");
    expect(recheck({ published_at: "2026-11-20T00:00:00Z", base_position: 12, last_position: 6 }, now)!.state).toBe("moving");
    expect(recheck({ published_at: "2026-11-20T00:00:00Z", base_position: 12, last_position: 2.5 }, now)!.state).toBe("top3");
  });
});

describe("sanitizeHtml blocks script injection", () => {
  const attacks = ['<img src=x onerror=alert(1)>', '<img/onerror=alert(1) src=x>', '<svg/onload=alert(1)>', '<a href="javascript:alert(1)">x</a>', '<a href=javascript:alert(1)>x</a>',
    '<a href="&#106;avascript:alert(1)">x</a>', '<a href="java&#x09;script:alert(1)">x</a>', '<a href="data:text/html,<script>alert(1)</script>">x</a>', '<iframe src="https://evil"></iframe>',
    '<scr<script>ipt>alert(1)</script>', '<details open ontoggle=alert(1)>x</details>', '<p style="background:url(javascript:alert(1))">x</p>', '<form><button formaction=javascript:alert(1)>x</button></form>',
    '<math><mtext></form><form><mglyph><style></math><img src onerror=alert(1)>', '<!--<img src=x onerror=alert(1)>-->', '<base href="https://evil/">', '<meta http-equiv="refresh" content="0;url=https://evil">'];
  it.each(attacks)("%s", (a) => {
    const o = sanitizeHtml(a);
    const doc = o.replace(/&lt;[^]*?(&gt;|$)/g, ""); // escaped text is harmless
    expect(doc).not.toMatch(/<[^>]*\son\w+=|javascript:|data:text|<(script|iframe|svg|math|form|style|base|meta|button)\b/i);
  });
  it("keeps normal article HTML", () => {
    const html = '<h2>Title</h2><p>Hi <a href="/x" target="_blank" rel="noopener">link</a> &amp; <strong>bold</strong></p><ul><li>a</li></ul><img src="https://x.com/a.png" alt="A"><table><tr><td colspan="2">c</td></tr></table>';
    expect(sanitizeHtml(html)).toBe(html);
    expect(sanitizeHtml("<h1>Big</h1>")).toBe("<h2>Big</h2>");
    expect(sanitizeHtml('<a href="mailto:a@b.co">m</a>')).toBe('<a href="mailto:a@b.co">m</a>');
  });
});
