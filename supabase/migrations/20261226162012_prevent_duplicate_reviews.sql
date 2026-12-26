-- Keep one original per user/title. Abort rather than discard different reviews or likes.
set local lock_timeout = '3s';
lock table public.reviews, public.review_likes in share row exclusive mode;

create temporary table review_duplicate_pairs on commit drop as
select id as duplicate_id, original_id
from (
  select id,
    first_value(id) over (partition by user_id,media_id order by created_at asc nulls last,id) as original_id,
    row_number() over (partition by user_id,media_id order by created_at asc nulls last,id) as position
  from public.reviews
) ranked
where position > 1;

do $$
begin
  if exists (
    select 1 from review_duplicate_pairs p
    join public.reviews d on d.id=p.duplicate_id
    join public.reviews o on o.id=p.original_id
    where (d.comment,d.rating,d.is_spoiler) is distinct from (o.comment,o.rating,o.is_spoiler)
  ) then
    raise exception 'Different review texts, ratings or spoiler flags require manual review';
  end if;
  if exists (
    select 1 from review_duplicate_pairs p
    join public.review_likes l on l.review_id=p.duplicate_id
  ) then
    raise exception 'Duplicate reviews with likes require manual review before removal';
  end if;
end $$;

-- Keep a private rollback copy, including the original IDs and timestamps.
create schema if not exists hal_private;
create table if not exists hal_private.review_duplicate_backup_20261226
  (like public.reviews including defaults);
revoke all on hal_private.review_duplicate_backup_20261226 from public, anon, authenticated;
alter table hal_private.review_duplicate_backup_20261226 enable row level security;
insert into hal_private.review_duplicate_backup_20261226
select r.* from public.reviews r join review_duplicate_pairs p on p.duplicate_id=r.id;

delete from public.reviews r using review_duplicate_pairs p where r.id=p.duplicate_id;
alter table public.reviews add constraint reviews_one_per_user_media unique(user_id,media_id);
