# HAL9000 architecture

- `src/pages`: route-level screens and administration.
- `src/components`: shared UI and dashboard sections.
- `src/games`: games and quiz data.
- `src/services`: TMDB URL helper and Supabase client.
- `src/constants`: shared lists.
- `api`: server-side TMDB proxy.

This phase moves modules and updates imports without intentional behavior changes. Further extraction of hooks and business logic should be incremental. Local validation: npm run build, npm run dev, test routes, auth, reviews, games, polls and streaming search. Keep existing .env.local configuration.

## Review feed

Apply the additive Supabase migration in `supabase/migrations` before deploying the paginated feed. The read-only view uses caller permissions; it returns one public card per title. Local databases without the view fall back to the original catalogue query. The primary feed and rating sort fetch 16 cards at a time; year, genre and localized-title filters need catalogue metadata.

Vercel rewrites only the app’s known browser routes to `index.html`; direct links and reloads work without intercepting `/api` or static assets.

## Initial JavaScript
The feed and navigation remain eager. Other sections, individual games, title pages and account screens use React lazy imports with a loading fallback. To measure a cold start against another revision, build both with `npm run build -- --manifest` and compare the entry module plus its static imports (not the sum of optional chunks).

## Cinema challenges

The six challenges at `/juegos?grupo=nuevos` share a lazy-loaded game screen. The deck checks the relationships between titles against TMDB credits. Six Degrees measures the shortest path within the current board and its displayed cast.

By default, each account keeps its personal bests in the current browser. For shared rankings, apply `20270101200359_cinema_game_scores.sql` and `20270101230656_duel_modes.sql` in order after the profile and `hal_private` migrations, then build with `VITE_CINEMA_GAME_SCORES=true`. The mixed duel keeps the existing `taquilla` key. Each single-category duel has a separate `duelo-<mode>` key. Local records stay on the device. The client calculates points. PostgreSQL enforces account ownership, score limits and monotonic personal bests.

Run `node --test tests/integration/challenges.test.mjs` to check the rules and database policies in PGlite. Run `npm run test:e2e -- challenges.spec` for complete games with a simulated account and catalog.
