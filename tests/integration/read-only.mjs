// Explicit opt-in checks. No browser session, user records or response bodies are logged.
import {loadEnv} from 'vite'
import {createClient} from '@supabase/supabase-js'
import {createTmdbHandler} from '../../api/tmdb.js'
import {tmdbUrl} from '../../src/services/tmdb.js'

const env=loadEnv('development',process.cwd(),'')
async function check(service,read){
  try{
    const {status,ok}=await read()
    console.log(service, 'HTTP',status,ok?'OK':'FAIL')
    if(!ok) process.exitCode=1
  }catch{
    console.log(service,'UNAVAILABLE')
    process.exitCode=1
  }
}

await check('TMDB',async ()=>{
  let ok=false
  const response={
    setHeader(){},
    end(body){ok=JSON.parse(body).id===550}
  }
  await createTmdbHandler(()=>env.TMDB_API_KEY)(
    {method:'GET',url:tmdbUrl('movie/550?language=es-ES')},response
  )
  return {status:response.statusCode,ok:response.statusCode===200 && ok}
})

await check('Supabase',async ()=>{
  const client=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_ANON_KEY,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  })
  const {status,error}=await client.from('polls').select('id',{head:true})
    .eq('is_active',true).limit(1).abortSignal(AbortSignal.timeout(8000))
  return {status,ok:!error && status>=200 && status<300}
})
