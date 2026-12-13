import { supabase } from './supabaseClient.js';

export const FEED_PAGE_SIZE = 16;

export async function fetchFeedCards({ page = 0, pageSize = FEED_PAGE_SIZE, type, sort, signal }) {
  let query = supabase.from('hal_review_feed').select('id,api_id,media_type,title,poster_url,average_rating,latest_review_at,latest_comment', { count: 'exact' });
  if (type !== 'all') query = query.eq('media_type', type);
  if (sort === 'rating') query = query.order('average_rating', { ascending: false });
  const start = page * pageSize;
  const { data, error, count } = await query
    .order('latest_review_at', { ascending: false, nullsFirst: false })
    .order('id')
    .range(start, start + pageSize - 1)
    .abortSignal(signal);
  if (error) throw error;
  return {
    items: data.map(row => ({
      ...row,
      poster_url: row.poster_url || '',
      avg: Number(row.average_rating),
      firstReview: row.latest_comment ? { comment: row.latest_comment, created_at: row.latest_review_at } : null,
      year: 0,
      genres: [],
      hasUserReview: true,
      tmdbLoaded: false
    })),
    count
  };
}
