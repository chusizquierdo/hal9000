# HAL9000 architecture

- `src/pages`: route-level screens and administration.
- `src/components`: shared UI and dashboard sections.
- `src/games`: games and quiz data.
- `src/services`: TMDB URL helper and Supabase client.
- `src/constants`: shared lists.
- `api`: server-side TMDB proxy.

This phase moves modules and updates imports without intentional behavior changes. Further extraction of hooks and business logic should be incremental. Local validation: npm run build, npm run dev, test routes, auth, reviews, games, polls and streaming search. Keep existing .env.local configuration.
