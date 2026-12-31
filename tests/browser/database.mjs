// Each test owns a fresh in-memory dataset. No request is forwarded.
export async function simulateDatabase(route,url,db){
  const request=route.request()
  const method=request.method()
  const table=url.pathname.split('/').pop()
  const params=url.searchParams
  const headers={'access-control-allow-origin':'*','access-control-expose-headers':'content-range','content-range':'0-0/1'}
  const send=json=>route.fulfill({json,headers})
  const body=request.postData() ? request.postDataJSON() : null
  if(url.pathname.startsWith('/auth/')){
    if(table==='token') return send({user:db.user,access_token:'local',refresh_token:'local',expires_in:3600,token_type:'bearer'})
    return send(table==='logout'?{}:db.user)
  }
  const single=request.headers().accept?.includes('vnd.pgrst.object')
  if(method==='GET'||method==='HEAD'){
    if(table==='hal_public_profiles') return send([{...db.profile,review_count:db.profile.reviews?.[0]?.count}])
    if(table==='profiles') return send(params.has('id')||single ? db.profile : [db.profile])
    if (table === 'hal_review_feed' || table === 'hal_review_feed_indexed') {
      const offset = Number(params.get('offset') || 0)
      const limit = Number(params.get('limit') || 1000)
      const type = params.get('media_type')?.replace(/^eq\./, '')
      const byRating = params.get('order')?.startsWith('average_rating')
      const cards = db.media.filter(m => !type || m.media_type === type).map(m => {
        const reviews = db.reviews.filter(r => r.media_id === m.id)
          .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
        const latest = reviews[0]
        const { feed_release_year, feed_genre_ids, ...base } = m
        return {
          ...base,
          ...(table === 'hal_review_feed_indexed' ? {feed_release_year,feed_genre_ids} : {}),
          latest_comment: latest?.is_spoiler ? null : latest?.comment,
          latest_review_at: latest?.created_at,
          average_rating: reviews.length ? reviews.reduce((acc,r) => acc + Number(r.rating),0) / reviews.length : 0
        }
      }).sort((a,b) => (byRating ? b.average_rating - a.average_rating : 0)
        || (Date.parse(b.latest_review_at) || 0) - (Date.parse(a.latest_review_at) || 0)
        || String(a.id).localeCompare(String(b.id)))
      const results = cards.slice(offset,offset+limit)
      db.feedReads.push({ offset, limit, type, results:results.length })
      return route.fulfill({ json:results, headers:{ ...headers, 'content-range':results.length
        ? `${offset}-${offset+results.length-1}/${cards.length}` : `*/${cards.length}` } })
    }
    if(table==='media_items'&&params.get('select')?.includes('latest:reviews')) {
      const ids = params.get('id').slice(4,-1).split(',')
      return send(db.media.filter(m=>ids.includes(String(m.id))).map(m=>{
        const rows=db.reviews.filter(r=>r.media_id===m.id).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at))
        return {id:m.id,reviews:[{count:rows.length}],latest:rows.slice(0,1).map(r=>({user_id:r.user_id})),
          mine:rows.filter(r=>r.user_id===db.user.id),watchlist:db.watchlist.filter(w=>w.media_item_id===m.id)}
      }))
    }
    const rows=table==='media_items'?db.media.map(m=>({...m,reviews:db.reviews.filter(r=>r.media_id===m.id)})):db[table]??[]
    const matches=rows.filter(row=>[...params].every(([key,v])=>!v.startsWith('eq.')||String(row[key])===v.slice(3)))
    if(table==='poll_options') return send(matches.map(o=>({...o,user_votes:[{count:db.user_votes.filter(v=>v.option_id===o.id).length}]})))
    return send(single ? matches[0]??null : matches)
  }
  db.writes.push({table,method,body})
  const values=Array.isArray(body)?body:[body]
  if(table==='profiles') Object.assign(db.profile,body)
  const rows=table==='media_items'?db.media:db[table]
  if(!Array.isArray(rows)) return send([])
  const changed=[]
  for(const item of values){
    if(method==='POST'){
      const previous=rows.find(row=>item.id!=null && row.id===item.id)
      if(previous && params.get("on_conflict")==="id"){ Object.assign(previous,item); changed.push(previous); continue }
      const row={id:rows.length+1,...item}
      if(table==='reviews') Object.assign(row,{profiles:{username:'Tester'},review_likes:[]})
      rows.push(row)
      changed.push(row)
    }else{
      const index=rows.findIndex(r=>'eq.'+r.id===params.get('id'))
      if(index<0) continue
      if(method==='PATCH') Object.assign(rows[index],item)
      if(method==='DELETE') rows.splice(index,1)
    }
  }
  return send(single?changed[0]??null:changed)
}
