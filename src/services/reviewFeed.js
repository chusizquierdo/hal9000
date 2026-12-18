import { normalizeFeedGenres } from './feedMetadata.js';
import { supabase } from './supabaseClient.js';

export const FEED_PAGE_SIZE = 16;

export async function fetchFeedCards({ page = 0, pageSize = FEED_PAGE_SIZE, type, sort, signal, indexed = false }) {
  const view = indexed ? 'hal_review_feed_indexed' : 'hal_review_feed';
  const baseColumns = 'id,api_id,media_type,title,poster_url,average_rating,latest_review_at,latest_comment';
  const columns = indexed ? baseColumns + ',feed_release_year,feed_genre_ids' : baseColumns;
  let query = supabase.from(view).select(columns, { count: 'exact' });
  if (type !== 'all') query = query.eq('media_type', type);
  if (sort === 'rating') query = query.order('average_rating', { ascending: false });
  const start = page * pageSize;
  const { data, error, count } = await query
    .order('latest_review_at', { ascending: false, nullsFirst: false })
    .order('id')
    .range(start, start + pageSize - 1)
    .abortSignal(signal);
  if (indexed && ['PGRST205', '42P01', 'PGRST204', '42703'].includes(error?.code)) {
    return fetchFeedCards({ page, pageSize, type, sort, signal });
  }
  if (error) throw error;
  return {
    items: data.map(row => {
      const metadataAvailable = Number.isInteger(row.feed_release_year) && row.feed_release_year > 0 && Array.isArray(row.feed_genre_ids);
      return {
        ...row,
        poster_url: row.poster_url || '',
        avg: Number(row.average_rating),
        firstReview: row.latest_comment ? { comment: row.latest_comment, created_at: row.latest_review_at } : null,
        year: row.feed_release_year || 0,
        genres: normalizeFeedGenres(row.feed_genre_ids?.map(id => ({ id }))),
        hasUserReview: true,
        tmdbLoaded: metadataAvailable,
        metadataAvailable
      };
    }),
    count
  };
}
