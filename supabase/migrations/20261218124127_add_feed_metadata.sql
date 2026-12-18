-- Additive: old web/Android clients and the original feed view keep working.
set local lock_timeout = '2s';

alter table public.media_items
  add column if not exists feed_release_year integer,
  add column if not exists feed_genre_ids integer[];

create or replace view public.hal_review_feed_indexed with (security_invoker = true) as
select f.id, f.api_id, f.media_type, f.title, f.poster_url,
       f.average_rating, f.latest_review_at, f.latest_comment,
       m.feed_release_year, m.feed_genre_ids
from public.hal_review_feed f
join public.media_items m on m.id = f.id;

revoke all on public.hal_review_feed_indexed from public, anon, authenticated;
grant select on public.hal_review_feed_indexed to anon, authenticated;
