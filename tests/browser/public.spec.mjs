import {test,expect} from './fixture.mjs';
for(const path of ['/','/feed','/rankings','/upcoming','/trailers','/suggestions','/news','/leaderboard','/polls','/blu_ray_library','/juegos','/infiltrado','/taquilla','/reparto','/seis-grados','/direccion','/sinopsis','/quiz','/pixel','/timeline','/wordle','/soup','/match','/contact','/admin-panel','/donde-esta','/media/movie/550','/actor/1']){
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

test('registro y recuperación sin enviar correos', async ({page})=>{
  await page.goto('/')
  await page.getByRole('button',{name:'Iniciar Sesión',exact:true}).click()
  await page.getByRole('button',{name:/Regístrate/}).click()
  await expect(page.getByPlaceholder('Usuario')).toBeEditable()
  await page.getByRole('button',{name:/Ya estás registrado/}).click()
  await page.getByRole('button',{name:/Olvidaste/}).click()
  await expect(page.getByRole('button',{name:/Enviar enlace/i})).toBeVisible()
  await expect(page.getByPlaceholder('Contraseña')).toHaveCount(0)
})

test.describe('usuario estándar', ()=>{
  test.use({member:true})
  test('panel reservado a administradores',async ({page})=>{
    await page.goto('/admin-panel')
    await expect(page.getByRole('button',{name:'Perfil de Tester',exact:true})).toBeVisible()
    await expect(page.getByRole('heading',{name:'Acceso Restringido'})).toBeVisible()
  })
})

for(const path of ['/settings','/my-reviews','/watchlist','/notifications','/create']){
  test('acceso sin sesión '+path,async ({page,db})=>{
    await page.goto(path)
    const login=page.locator('main').getByRole('button',{name:/Iniciar sesión/i})
    await expect(page.locator("main input, main textarea")).toHaveCount(0)
    await expect(login).toBeVisible({timeout:2000})
    await login.click()
    await expect(page.getByPlaceholder('Correo electrónico')).toBeVisible()
    expect(db.writes).toEqual([])
  })
}
