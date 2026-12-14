// Made-up Search Console data for the demo (a small dental clinic).
import type { QueryPage } from "./seo";

export const DEMO_SITE = "https://www.brightsmile-dental.example/";
const P = (path: string) => DEMO_SITE + path;
const r = (query: string, page: string, impressions: number, position: number, clicks = Math.round(impressions * 0.01)): QueryPage => ({ query, page: P(page), impressions, position, clicks });

export const DEMO_ROWS: QueryPage[] = [
  r("brightsmile dental", "", 2400, 1.1, 900),
  r("teeth whitening cost", "teeth-whitening", 1900, 8.7),
  r("how much does teeth whitening cost", "teeth-whitening", 640, 10.2),
  r("teeth whitening price near me", "teeth-whitening", 420, 12.4),
  r("dentist open on saturday", "", 1300, 13.8),
  r("saturday dentist near me", "", 380, 16.1),
  r("invisalign vs braces", "invisalign", 980, 17.5),
  r("invisalign or braces for adults", "invisalign", 260, 19.2),
  r("how long does a root canal take", "root-canal", 870, 11.6),
  r("root canal recovery time", "root-canal", 450, 9.4),
  r("is teeth whitening safe for enamel", "teeth-whitening", 520, 21.3),
  r("dental implant cost", "implants", 760, 7.4),
  r("are dental implants painful", "implants", 330, 14.9),
  r("what to eat after tooth extraction", "blog/tooth-extraction", 1150, 22.8),
  r("emergency dentist", "emergency", 900, 2.1, 160),
  r("how to stop tooth pain at night", "emergency", 690, 18.4),
  r("kids dentist first visit", "kids", 300, 12.7),
  r("best toothpaste for sensitive teeth", "blog/sensitive-teeth", 610, 24.5),
  r("dental cleaning how often", "cleaning", 280, 9.9),
  r("wisdom teeth removal swelling", "blog/tooth-extraction", 410, 19.6),
];

export const DEMO_PAGES = [
  { page: P(""), clicks: 900 }, { page: P("teeth-whitening"), clicks: 60 }, { page: P("implants"), clicks: 40 }, { page: P("emergency"), clicks: 170 },
  { page: P("invisalign"), clicks: 20 }, { page: P("root-canal"), clicks: 25 }, { page: P("kids"), clicks: 8 }, { page: P("cleaning"), clicks: 12 },
  { page: P("blog/tooth-extraction"), clicks: 30 }, { page: P("blog/sensitive-teeth"), clicks: 9 },
];

export const demoDraft = (keyword: string) => ({
  title: keyword.replace(/\b\w/g, (c) => c.toUpperCase()) + ": A Clear Guide",
  meta: `Everything you need to know about ${keyword}, explained simply by our dental team.`,
  slug: keyword.replace(/[^a-z0-9]+/gi, "-").toLowerCase(),
  html: `<p><strong>Short answer:</strong> this is a demo article. With your own free Gemini key, AutoRank writes a complete, original article about “${keyword}” here, in your tone, usually in under a minute.</p>
<h2>What the real draft includes</h2>
<ul><li>An opening that answers the question in two sentences, so Google and AI answers can quote it</li><li>Sections that cover the related searches people already find you for</li><li>Links to your own pages, such as <a href="${P("emergency")}">emergency appointments</a></li><li>A short FAQ</li></ul>
<h2>Then you decide</h2>
<p>Edit anything, approve it, and AutoRank sends it to WordPress as a draft or publishes it. Four weeks later it checks whether the page moved up.</p>`,
});
