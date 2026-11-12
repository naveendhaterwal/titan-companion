# Handoff: Titan Exchange test clone + Milo companion

Written 2026-11-10 for the next AI (or person) picking this up. Read this whole file before changing anything.

## 1. What we are building

A **hardcoded test clone of titan.exchange** (a Solana DEX meta-aggregator) with **Milo**, a voice-first pixel-fox companion that walks around the page, points at controls, reacts to what you do, and answers questions.

- **Clone:** every page and control of the live site, matched visually at 1440px, where **every value and every action is hardcoded/simulated**: prices, quotes, balances, wallet connection, order placement, swap approval. Nothing talks to Titan's servers or a real wallet.
- **Only the LLM is live** (decision D-011 in `DECISIONS.md`), plus its speech-to-text. Everything else is fixed data.
- It is for testing/demos by the owner only. It stays labelled "independent demo, not affiliated with Titan".

## 2. Non-negotiable rules

1. **No real money paths.** No real wallet, no keys, no signing, no transaction building. Wallet and approvals are simulated and labelled "Simulated".
2. **No network calls** from the app except the LLM/STT provider. No live prices, no Titan API calls, no external charts. (Token logo image URLs already in `tokens.ts` are allowed.)
3. **Never invent facts about Titan** in user-facing text (fees, limits, features). Facts come from `RESEARCH_TITAN_UMBRA.md` or the docs content in `apps/web/lib/products/titan/docs/content/`. Simulated numbers are fine but must look like demo data.
4. **No copying Titan's brand artwork** (logo SVG, helmet medals, partner logos). Use our own marks, letter badges, Fraunces serif in place of their licensed font.
5. **No real people's data.** Leaderboard traders are invented.
6. **Docs text is our own words** (verified: every page < 10% verbatim 10-word runs against the original). Facts, tables, code identifiers stay exact.
7. **Keep every `data-companion="..."` attribute.** Milo's pointing, page reactions and the e2e tests depend on them. Add new ids for new controls.
8. **Don't bypass bot protection** (no spoofed browser headers against titan.exchange APIs). Observe the site through a real browser only.
9. **Commit locally only. Never push.** Commit messages end with the attribution line the harness asks for.
10. The owner wants explanations with every change: cause and mechanism, how it was proved, why this fix vs alternatives, behaviour at scale/failure, what keeps it maintainable. Concrete and brief.

## 3. Repo map and how to run

pnpm monorepo, Next.js 16 (App Router), React 19, Tailwind 4, `motion`, Zod, Vitest, Playwright, MCP SDK.

| Path | What |
|---|---|
| `apps/web/app/(titan)/titan/*` | Clone pages: `swap`, `spot` (alias, `?inputMint-outputMint`), `limit`, `pro`, `profile`, `rewards`, `rewards/[slug]`, `leaderboard`, `forge`, `learn`, `knowledge`, `demo` |
| `apps/web/app/(gitbook)/titan/docs/[[...slug]]` | GitBook clone, 85 pages, both spaces (Products + Developer Docs) |
| `apps/web/app/(titan)/layout.tsx` | Shared header, ticker (`HideOn` decides where), modals, footer |
| `apps/web/components/titan/` | Header, ticker, SwapCard, Pro view, modals; `spot/`, `pro/`, `pages/`, `rewards/`, `devdocs/` subfolders |
| `apps/web/lib/products/titan/` | `state.ts` (all simulated app state, `useTitan()`), `tokens.ts` (24 hardcoded tokens), `mock-quotes.ts`, `rewards.ts`, `devdocs.ts` (docs nav), `docs/` (docs content as typed blocks), `fixtures/` (leaderboard, forge, profile) |
| `apps/web/components/companion/` | Milo: `Pet.tsx`, `pet-sprite.ts`, `PetLayer.tsx` (walking, page reactions), `Panel.tsx`, `CompanionProvider.tsx` |
| `apps/web/lib/server/llm/orchestrator.ts` | The LLM turn: system prompt, tools, reply validation (`keepOnDocs`, `answerOnly`) |
| `apps/web/lib/server/llm/rules.ts` | No-LLM fallback answers |
| `packages/titan-mcp` | MCP server: `titan_faq` (11 verified FAQ answers), quote/explain tools |
| `clone-reference/` (gitignored) | REA evidence from the live site, see section 6 |

Run (from repo root):

```
pnpm install --frozen-lockfile
pnpm --filter @companion/web dev          # http://localhost:3200
pnpm typecheck && pnpm test               # all packages
cd apps/web && npx playwright test        # e2e, needs the dev server on 3200
```

Keys live only in `apps/web/.env.local` (gitignored). Never print or commit them.

If pages return 500 with "Can't resolve 'zod' / '@companion/mcp-kit'": the per-package `node_modules` links are missing and pnpm's cache lies. Move `node_modules/.pnpm-workspace-state.json` aside and re-run `pnpm install --frozen-lockfile --prefer-offline`.

## 4. Status right now

Git: branch `feat/companion-milestone-1`, last commit `475d60a` (pulled fast-forward from `https://github.com/RajAditya7777/titan.git`, remote name `titan`). **Nothing below "uncommitted" is committed yet.** `stash@{0}` holds older local work (Antigravity's + pet colour tweaks) from before the pull; a patch/tar backup was also made. Decide with the owner before dropping it.

Checks at the time of writing: `tsc` clean, 132/132 unit tests pass, all clone routes return 200.

| Area | State |
|---|---|
| Rewards list + 11 campaign pages | Done, committed. Measured ±1px vs live. |
| GitBook docs clone (85 pages) | Done, committed. Search, space switcher, nested sidebar, TOC, code tabs, copy. |
| `titan_faq` tool + first-swap tour | Done, committed. |
| Pet in Titan colours (gold/cream/charcoal, green eyes) | Done (tokens in `globals.css`). Antigravity has overwritten this twice; re-check. |
| Header, More menu, wallet menu, ticker, 24 tokens | Done, **uncommitted**. Pixel-matched to live. |
| Leaderboard, Forge, Profile pages + `test/titan-pages.test.ts` | Done, **uncommitted**. Invented traders, simulated flows. |
| Spot page (5 order types, token picker, Paste CA, market panel, embedded-wallet gate, DCA/Conditional/Slice forms) | **Built but not verified.** All `components/titan/spot/*` are wired into `SwapCard.tsx`/`LimitOrderCard.tsx`. The building agent was cut off by a usage limit before its own screenshot comparison and e2e run. `spot/PairFields.tsx` is unused. |
| Pro terminal (guided tour, asset explorer, chart, order panel, bottom tabs) | **Built but not verified.** All `components/titan/pro/*` are wired into `TitanProView.tsx`. Same cut-off. |
| Milo answering genuine questions from the docs | **Not started** (task T4). |

## 5. Remaining work, in order

Each task: do it, verify it, then commit it on its own. Explain per rule 10.

### T1. Verify and finish the Spot page
Files: `components/titan/SwapCard.tsx`, `LimitOrderCard.tsx`, `ReviewSwapModal.tsx`, `SettingsDrawer.tsx`, `components/titan/spot/*`, `lib/products/titan/state.ts`, `mock-quotes.ts`, `app/(titan)/titan/{swap,spot,limit}/page.tsx`.
- Compare each tab at 1440px against `clone-reference/live-screenshots/live-spot.png`, `live-limit.png`, `live-limit-panel.png`, `live-dca.png`, `live-slice.png`, `live-tokens.png`. Fix what you can measure.
- Live layout facts: left "Order types" list (Instant, Limit [Beta], DCA, Conditional, Slice [New]), active item white with gold arrow; no card around the form; Prime pill + "DART: Auto" + chart toggle + refresh above the Sell box; empty defaults ("0", "≈ $0.00", "Balance: -"); default pair USDC → SOL; URL `/spot?<inputMint>-<outputMint>`.
- DCA/Conditional/Slice show the "Titan embedded wallet" gate when no embedded wallet; after simulated connect + create, show the forms (fields and limits from `docs/content/dev-orders-more.ts`).
- Click every control; each must do something. Then `npx playwright test -g "swap|pet reacts|guided swap|stop"`. Only update a test if it asserted the old pre-filled amount "1".

### T2. Verify and finish the Pro terminal
Files: `components/titan/TitanProView.tsx`, `components/titan/pro/*`, `app/(titan)/titan/pro/page.tsx`.
- Compare with `live-pro.png`, `live-pro-clean.png`, `live-tour1.png` … `live-tour9.png` (the live guided tour steps; rewrite their text in our own words).
- Tour remembers dismissal (localStorage in try/catch). Timeframes, indicators, watchlist star, Holdings/Open orders/Order history, Buy/Sell with 5–Max, simulated fills must all work.

### T3. Integration fixes
- **Ticker visibility:** live shows the scrolling ticker on Swap only (not Rewards, Profile, Leaderboard, Forge; check Pro). Change `HideOn` in `app/(titan)/layout.tsx` accordingly, then re-adjust top padding in `components/titan/pages/*` so headings land where live has them (live: "Leaderboard" heading ~y=165, "Connect your wallet" ~y=220 at 1440×900).
- **e2e:** `e2e/companion.spec.ts` "the pet persists across client-side navigation" clicks `[data-companion="titan-nav-limit"]`, which now lives inside the More menu. Open More first.
- **Companion page registry** (`lib/companion/registry.ts`): add pages/prefixes for `titan_leaderboard`, `titan_forge`, `/titan/spot`, `/titan/docs/` (the docs prefix exists only in the working tree), and register the new `data-companion` ids so Milo can point at them.
- **Page reactions** (`lib/companion/page-reactions.ts`): add reactions for new controls (order-type tabs, token picker, embedded wallet creation, leaderboard tabs, forge clean-up).

### T4. Milo answers genuine questions (retrieval, not retraining)
The LLM is a hosted model, so "training" here means **grounding**: let Milo search our own 85 docs pages and FAQ and answer only from what he finds.
- Read `lib/server/llm/orchestrator.ts` first: on Titan pages it currently runs in "sees and knows" mode with **no tools** (`seesAndKnows(page) ? { tools: [] }`, ~line 289) and answers from page context. The docs tool must be available in that mode too.
- Build `lib/products/titan/docs/search.ts`: index every page via `toMarkdown(title, content)` from `docs/schema.ts`, split into heading-level chunks, score with a simple BM25/keyword scorer (no embeddings service: no new network calls), return the top 3 chunks with page title and `/titan/docs/...` URL.
- Expose it to the LLM as a local function tool (e.g. `titan_docs_search`) handled inside the orchestrator (not MCP), alongside `titan_faq`. Prompt: answer only from tool results and the FAQ; if nothing relevant is found, say so plainly and offer the closest page; never invent fees/limits; keep answers 1–3 spoken sentences; put the page link in the panel (not spoken).
- Use the same search in `rules.ts` so the no-LLM fallback also answers.
- Tests: a table of ~20 real user questions ("what is the minimum limit order", "how do I get an API key", "what does DART stand for", "why did my swap fail", "what is Prime mode", "how much does the Build plan cost", …) each asserting the expected page is in the top 3. Plus one "unknown question" case that must return nothing.
- Verify in the browser with the panel: ask 5 of those questions on the Swap page and 2 on a docs page (answer must stay on the docs page: `keepOnDocs`).

### T5. Final verification and commit
- `pnpm typecheck && pnpm test`, full `npx playwright test`, click-through of every page.
- Commit in logical pieces (header/ticker/tokens; new pages; spot; pro; integration; Milo docs search). Never push.

### Later / owner decisions
- What to do with `stash@{0}` (old local work) and the stray untracked `lib/` folder at the repo root (an old Umbra copy, unused).
- `.claude/launch.json` was changed locally to run `pnpm --filter @companion/web dev` (the pulled version pointed at another machine's Node path). Decide whether to commit it.
- Antigravity and other agents have edited the same files concurrently and overwritten work (rewards page, pet colours, docs route). Coordinate before big edits; re-check `globals.css` pet tokens.
- Proposed separately: a Chrome extension that shows Milo on the real titan.exchange and its GitBook (guidance only, never clicks or reads wallet data).

## 6. Reference evidence and how to gather more (REA)

`clone-reference/` (gitignored, Titan's material, do not commit):
- `live-screenshots/`: live pages at 1440px (spot tabs, token picker, pro + tour steps, profile, leaderboard, forge, more menu, header).
- `our-screenshots/`: our pages after the last build round.
- `live-api/`: real response shapes captured from the page load (`/api/tokens/dart`, `/api/prices`, `/api/tokens/lists`, `/api/fee-mints`, `/api/jito-status`, `/api/campaigns/get`, `/api/version`, an RPC call). Use them for fixture shapes only.
- `spot-controls.txt`: every control on the live spot page from the accessibility tree.
- `tools/`: `cdp.mjs <tabId> "<js>"` (evaluate JS in a tab), `shot.mjs <tabId> <out.png>` (screenshot to disk), `png.sh` (decode an REA screenshot evidence file), `reload.mjs`. They expect Chrome's DevTools port on 9333.

To observe the live site again:

```
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
  --remote-debugging-port=9333 --remote-debugging-address=127.0.0.1 \
  --user-data-dir=/tmp/rea-chrome --window-size=1440,900 about:blank &
curl -s --max-time 15 -X PUT "http://127.0.0.1:9333/json/new?https://titan.exchange/spot"
```

REA tools (`mcp__rea__*`, load via ToolSearch) that worked:
- `inspect_web_page` (DOM, accessibility tree, network shapes) on a settled tab; output is large, saved to a file, query it with `jq`. It fails if the page navigates during the window.
- `capture_browser_scenario` to record a page load with network bodies: `browser: {mode:"connect", cdp_endpoint, target_id}`, `start_url: {url}`, `actions: [{action:"wait_for_timeout", step_id:"x", duration_ms:8000}]`, `capture: {network:{response_body:true}}`. Click actions need `locator: {kind:"role"|"css"|"test_id", ...}`. Bodies over 64 KB are dropped unless limits are raised.
- `capture_web_screenshot` returns base64 inside JSON (large); for routine screenshots `tools/shot.mjs` is cheaper.

Live site facts worth knowing: logged out, DCA/Conditional/Slice/Profile/Forge are wallet-gated, so their connected screens are built from the docs, not copied. More menu = Leaderboard, Forge, About (external). Leaderboard tabs: Spot volume, Limit order volume, Edge, DCA volume, Conditional volume; 100 rows, 10 per page.
