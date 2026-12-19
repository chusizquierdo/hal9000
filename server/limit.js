// Fixed window per warm instance. Only trust the platform's IP header on Vercel.
export function limited(handler, maximum, vercel = false, now = Date.now) {
  const counts = new Map()
  let end = 0
  return (req,res) => {
    const time = now()
    if (time >= end) {
      counts.clear()
      end = time + 60000
    }
    const ip = (vercel && req.headers['x-vercel-forwarded-for']?.split(',')[0]) || req.socket?.remoteAddress || 'unknown'
    const count = counts.get(ip) || 0
    if (count >= maximum || (!count && counts.size >= 10000)) {
      res.statusCode = 429
      res.setHeader('Cache-Control','no-store')
      res.setHeader('Retry-After',Math.ceil((end-time)/1000))
      return res.end()
    }
    counts.set(ip,count+1)
    return handler(req,res)
  }
}
