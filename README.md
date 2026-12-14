# AutoRank

SEO articles planned from your own Search Console data. AutoRank finds the searches where Google already shows a site on positions 4–30, groups them into topics, plans a content calendar, writes drafts with the customer's own Google Gemini key, and publishes to WordPress after approval. Four weeks later it re-checks each article's position.

Live: https://autorank-537.pages.dev · Demo: https://autorank-537.pages.dev/app?demo=1 · Part of [Talha Labs](https://talha-labs.pages.dev).

## How it works

- **Near wins** (`src/lib/seo.ts`): query + page rows from the last 28 days. Brand queries and top-3 queries are skipped, similar queries are grouped (token Jaccard), and each group becomes either a *new article* or an *improve this page* task. Sorted by estimated extra clicks at position 3 (CTR curve).
- **Calendar**: picked items are spread over the coming weeks on fixed weekdays (posts per week is a setting).
- **Writing**: prompts ask for an answer-first intro, sections for the related searches, an FAQ, links to the site's own related pages, and no invented numbers or quotes. The reply is JSON, parsed and sanitised (no scripts, iframes, event handlers or `javascript:` links).
- **Bring your own key**: the Gemini key is stored in the browser (localStorage) and sent straight to Google. The server never sees it. The newest stable `gemini-*-flash` model the key can use is picked automatically.
- **Publishing**: WordPress REST API with an application password (stored AES-GCM encrypted). Drafts or published posts; page improvements are copied by hand.
- **Re-check**: published URLs are matched against Search Console page positions; articles that haven't moved after 4 weeks are flagged.
- **Plans**: 7-day free trial, then paid accounts are switched on in `/admin`.

| Part | Tech |
|---|---|
| Frontend | Next.js 16 static export, Tailwind v4 |
| API | Cloudflare Pages Functions (`functions/`) |
| Database | Cloudflare D1 (`migrations/`) |
| Auth | Google sign-in with `webmasters.readonly` |
| AI | Google Gemini, customer's own key, called from the browser |

## Run and deploy

```bash
npm install
npm test
npm run deploy
```

Secrets (Pages project `autorank`): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`, `ADMIN_KEY`.

## License

MIT
