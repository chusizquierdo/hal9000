# TMDB configuration

Set TMDB_API_KEY (without VITE_ prefix) in Vercel Preview and Production environment variables. For local development add it to .env.local and run npm run dev. Existing Supabase variables are unchanged. Rotate the previously exposed TMDB key after deploying and verifying the new version. The old key remains in Git history. The public read-only proxy restricts paths and parameters but is not a rate limiter; configure platform rate limiting if abuse occurs.
