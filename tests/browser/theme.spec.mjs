import {test, expect} from './fixture.mjs'
import {sections} from './sections.mjs'

// Render CSS colors into sRGB so Tailwind's OKLCH colors are measured too.
// Gradients, photography and disabled controls require separate visual review.
function contrastIssues() {
  const ctx = document.createElement('canvas').getContext('2d', {willReadFrequently:true})
  const luminance = () => {
    const [r,g,b] = Array.from(ctx.getImageData(0,0,1,1).data, channel => {
      const c=channel/255
      return c<=0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4
    })
    return 0.2126*r+0.7152*g+0.0722*b
  }
  const issues=[]
  for(const el of document.querySelectorAll('body *')) {
    if(!el.checkVisibility({opacityProperty:true}) || el.closest('svg, :disabled')) continue
    const input=el.matches('input:not([type=range]), textarea, select')
    if(!input && !Array.from(el.childNodes).some(n=>n.nodeType===3 && n.textContent.trim())) continue
    const backgrounds=[]
    for(let node=el;node;node=node.parentElement) {
      const style=getComputedStyle(node)
      if(style.backgroundImage!=='none') break
      backgrounds.push(style.backgroundColor)
      if(style.backgroundColor.startsWith('rgb(')) break
    }
    if(!backgrounds.at(-1)?.startsWith('rgb(')) continue
    for(const bg of backgrounds.reverse()){
      ctx.fillStyle=bg
      ctx.fillRect(0,0,1,1)
    }
    const bg=luminance()
    const style=getComputedStyle(el)
    ctx.fillStyle=style.color
    ctx.fillRect(0,0,1,1)
    const fg=luminance()
    const ratio=(Math.max(bg,fg)+0.05)/(Math.min(bg,fg)+0.05)
    const large=parseFloat(style.fontSize)>=(Number(style.fontWeight)>=700?18.67:24)
    if(ratio < (large?3:4.5)) issues.push([el.tagName,el.className,ratio.toFixed(2)])
  }
  return issues
}

test('cambiar tema con teclado, conservarlo y volver al oscuro',async ({page,db})=>{
  db.media.push({id:1,api_id:'8000',title:'Registro',media_type:'movie'})
  db.reviews.push({id:1,media_id:1,comment:'Texto de reseña',rating:8,created_at:'2026-01-01'})
  await page.goto('/')
  const dark=page.getByRole('button',{name:'Modo oscuro'})
  const light=page.getByRole('button',{name:'Modo claro'})
  const photo=page.locator('main img').first()
  await expect(photo).toBeVisible()
  const src=await photo.getAttribute('src')
  const header=page.locator('header')
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  const original=await header.evaluate(el=>getComputedStyle(el).backgroundColor)
  await light.press('Enter')
  await expect(dark).toBeVisible()
  await expect(header).not.toHaveCSS('background-color',original)
  await expect(photo).toHaveAttribute('src',src)
  await expect(photo).toHaveCSS('filter','none')
  await expect(page.getByText(/Texto de reseña/)).toBeVisible()
  expect(await page.evaluate(contrastIssues)).toEqual([])
  await page.reload()
  await expect(dark).toBeVisible()
  await page.getByRole('button',{name:'Iniciar Sesión',exact:true}).click()
  await expect(page.getByPlaceholder('Correo electrónico')).toBeVisible()
  expect(await page.evaluate(contrastIssues)).toEqual([])
  await page.goto('/rankings')
  await dark.click()
  await page.reload()
  await expect(light).toBeVisible()
  await expect(header).toHaveCSS('background-color',original)
})

for (const theme of ['dark','light']) test.describe('Contraste '+theme,()=>{
  test.use({member:'admin'})
  for(const [path,content] of Object.entries(sections)){
    test('contraste '+path,async ({page})=>{
      await page.addInitScript(value=>localStorage.setItem('hal9000.theme',value),theme)
      await page.goto(path)
      await expect(page.getByText(content).first()).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('data-theme',theme)
      await expect(page.locator('html')).toHaveCSS('color-scheme',theme)
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1)
      expect(await page.evaluate(contrastIssues)).toEqual([])
    })
  }
})
