export const feeds = [
  ['Espinof', 'https://www.espinof.com/rss2.xml'],
  ['Fotogramas', 'https://www.fotogramas.es/rss/all.xml/'],
  ['Sensacine', 'https://www.sensacine.com/rss/noticias.xml'],
]

export function safeUrl(value, domain) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return ''
    if (domain && url.hostname !== domain && !url.hostname.endsWith('.' + domain)) return ''
    return url.href
  } catch { return '' }
}

const plain = value => String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g,' ').trim()
export const fold = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()

export function normalizeArticle(item, [source, feed]) {
  const domain = new URL(feed).hostname.replace(/^www\./,'')
  const url = safeUrl(item?.link, domain)
  const title = plain(item?.title)
  if (!url || !title) return null
  const image = [item.enclosure?.link, item.media?.content?.url, item.thumbnail,
    String(item.content).match(/<img[^>]+src=["'](https:\/\/[^"']+)/i)?.[1]]
    .map(value => safeUrl(value)).find(Boolean)
  const date = Date.parse(String(item.pubDate).replace(' ','T'))
  return {source, title, url, image, date: Number.isFinite(date) ? date : 0,
    summary: plain(item.description || item.content).slice(0,170),
    content: plain(item.content || item.description).slice(0,1600)}
}

export async function fetchArticles(signal) {
  const results = await Promise.allSettled(feeds.map(async feed => {
    const controller = new AbortController()
    const stop = () => controller.abort()
    signal.addEventListener('abort', stop, {once:true})
    const timeout = setTimeout(stop, 7500)
    try {
      const response = await fetch('https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(feed[1]),
        {signal:controller.signal, referrerPolicy:'no-referrer', credentials:'omit'})
      if (!response.ok) throw new Error('Fuente no disponible')
      const data = await response.json()
      if (data.status !== 'ok' || !Array.isArray(data.items)) throw new Error('Fuente no disponible')
      return data.items.slice(0,30).map(item => normalizeArticle(item,feed)).filter(Boolean)
    } finally {
      clearTimeout(timeout)
      signal.removeEventListener('abort',stop)
    }
  }))
  const rows = results.flatMap(result => result.value || []).sort((a,b)=>b.date-a.date)
  const seen = new Set()
  const articles = rows.filter(article => {
    const key = article.url.split(/[?#]/)[0]
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return { articles, unavailable: feeds.filter((_,i)=>results[i].status==='rejected').map(f=>f[0]) }
}
