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

## Sentry environments

Browser error reporting, tracing and Replay only start on the public production HTTPS aliases. Local development, local production builds, automated browser tests and Vercel previews leave the SDK uninitialized. The production hostname allowlist lives in `src/services/sentryEnvironment.js`; update it when adding a public domain. An explicit non-production Vercel environment always disables telemetry.
