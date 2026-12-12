import { test, expect } from '@playwright/test';
const movie={id:550,title:'Fight Club',media_type:'movie',overview:'Test synopsis',release_date:'1999-10-15',poster_path:null,genres:[],runtime:139};
test.beforeEach(async ({page})=>{
 await page.route('**/*',async route=>{
 const u=new URL(route.request().url());
 if(u.hostname==='127.0.0.1' && u.pathname!=='/api/tmdb') return route.continue();
 if(u.pathname==='/api/tmdb'){
 const p=u.searchParams.get('path')||'';
 const data=p.includes('search/')?{results:[movie],total_pages:1,total_results:1}:p.includes('/credits')?{cast:[],crew:[]}:p.includes('/watch/providers')?{results:{ES:{flatrate:[]}}}:p.includes('/videos')?{results:[]}:p.includes('movie/550')?movie:{results:[],total_pages:1,total_results:0};
 return route.fulfill({json:data});
 }
 if(u.hostname==='test.invalid') return route.fulfill({json:u.pathname.includes('/auth/')?{user:null}:[],headers:{'access-control-allow-origin':'*','content-range':'0-0/0'}});
 return route.abort();
 });
});
for(const path of ['/','/feed','/rankings','/upcoming','/trailers','/suggestions','/news','/leaderboard','/polls','/blu_ray_library','/quiz','/pixel','/timeline','/wordle','/soup','/match','/contact','/admin-panel','/donde-esta','/media/movie/550','/actor/1']){
 test('route '+path,async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const response=await page.goto(path);
 expect(response.status()).toBe(200);
 await expect(page.locator('#root')).not.toBeEmpty();
 await expect(page.getByText('HAL9000',{exact:true}).first()).toBeVisible();
 await page.waitForTimeout(500);
 expect(errors).toEqual([]);
 });
}
test('streaming search and details',async({page})=>{
 await page.goto('/donde-esta');
 await expect(page.getByRole('heading',{name:'¿Dónde está?'})).toBeVisible();
 const input=page.getByPlaceholder('Busca películas o series...');
 await input.fill('Fight Club');
 await input.press('Enter');
 await page.getByRole('button',{name:/Fight Club/}).click();
 await expect(page).toHaveURL(/\/donde-esta\/movie\/550/);
 await expect(page.getByRole('heading',{name:'Fight Club'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Sinopsis'})).toBeVisible();
});
test('login form opens',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Iniciar Sesión',exact:true}).click();
 await expect(page.getByPlaceholder('Correo electrónico')).toBeVisible();
 await expect(page.getByPlaceholder('Contraseña')).toBeVisible();
});
