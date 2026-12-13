-- Read-only card summaries. Caller permissions and Row Level Security still apply.
create view public.hal_review_feed with (security_invoker = true) as
select m.id, m.api_id, m.media_type, m.title, m.poster_url,
       coalesce(r.average_rating, 0) as average_rating,
       r.created_at as latest_review_at,
       case when not coalesce(r.is_spoiler, false) then left(r.comment, 280) end as latest_comment
from public.media_items m
left join (
  select distinct on (media_id)
         media_id, created_at, comment, is_spoiler,
         avg(coalesce(rating, 0)) over (partition by media_id) as average_rating
  from public.reviews
  order by media_id, created_at desc nulls last, id desc
) r on r.media_id = m.id;

revoke all on public.hal_review_feed from public, anon, authenticated;
grant select on public.hal_review_feed to anon, authenticated;
