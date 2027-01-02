import { challenges } from '../games/challenges.js'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Aperture, Bell, Bookmark, CalendarDays, ChevronDown, CirclePlay, Clapperboard,
  Compass, Dices, Film, Gamepad2, Grid2x2, House, Library, ListOrdered, LogOut,
  Mail, Menu, MessageCircle, Newspaper, Plus, Search, Settings, Shield, Sparkles,
  Star, Trophy, Type, UserRound, Users, X
} from 'lucide-react'
import { Brand, Button } from './Interface.jsx'
import AndroidDownload from './AndroidDownload.jsx'
import ThemeToggle from './ThemeToggle.jsx'

const explore = [
  ['suggestions','¿Qué ver?',Sparkles], ['donde-esta','¿Dónde está?',Search],
  ['upcoming','Próximos Estrenos',CalendarDays], ['trailers','Próximos Tráilers',CirclePlay]
]
const community = [
  ['rankings','Tops',Star], ['leaderboard','Ranking de críticos y juegos',ListOrdered],
  ['porras','Premios y porras',Trophy], ['oscars','Histórico de los Óscar',Film],
  ...(import.meta.env.DEBATES_ENABLED ? [['debates','Debates de cine',MessageCircle]] : [])
]
const library = [
  ['my-reviews','Mis reseñas',Clapperboard,true], ['watchlist','Películas pendientes',Bookmark,true],
  ['blu_ray_library','Mi videoteca',Library]
]
const games = [
  ['juegos','Todos los juegos',Gamepad2],
  ...Object.entries(challenges).map(([id,{name,icon}])=>[id,name,icon]),
  ['quiz','Trivial Quiz',Dices], ['pixel','Pixelado',Grid2x2], ['timeline','Cronología',ListOrdered],
  ['wordle','Wordle',Type], ['soup','Sopa de Letras',Search], ['match','CineMatch',Aperture]
]
const contact = ['contact','Contactar Admin',Mail]
const news = ['news','Noticias',Newspaper]
const groups = [['explore','Explorar',Compass,explore],['community','Comunidad',Users,community],
  ['library','Mi cine',Library,library],['games','Juegos',Gamepad2,games]]

export default function NavbarTabs({session,profile,isAdmin,unread,suggestions,signIn,logout,home}) {
  const {pathname} = useLocation()
  const navigate = useNavigate()
  const [open,setOpen] = useState('')
  const root = useRef(null)
  const member = session && !session.isGuest
  const path = pathname.split('/')[1] || 'feed'
  const inGroup = items => items.some(([id])=>id===path)
  const atHome = ['feed','movie','media','actor'].includes(path)
  function close(restore=false) {
    setOpen('')
    if(restore) Array.from(document.querySelectorAll('.hal-header button[aria-expanded=true]')).find(el=>el.offsetWidth)?.focus()
  }
  useEffect(()=>{
    if(!open) return
    const outside = e => { if(!root.current?.contains(e.target)&&!e.target.closest?.("dialog")) setOpen('') }
    const resize = () => setOpen('')
    document.addEventListener('pointerdown',outside)
    document.addEventListener('focusin',outside)
    window.addEventListener('resize',resize)
    return ()=>{
      document.removeEventListener('pointerdown',outside)
      document.removeEventListener('focusin',outside)
      window.removeEventListener('resize',resize)
    }
  },[open])
  function keys(e) {
    if(!open) return
    if(e.key==='Escape') { e.preventDefault(); close(true); return }
    if(!['ArrowDown','ArrowUp'].includes(e.key)) return
    const links = [...root.current.querySelectorAll('.hal-menu a,.hal-menu button')].filter(el=>el.offsetWidth)
    if(!links.length) return
    e.preventDefault()
    const offset = e.key==='ArrowDown' ? 1 : -1
    const index = links.indexOf(document.activeElement)
    links[index<0 ? (offset>0?0:links.length-1) : (index+offset+links.length)%links.length].focus()
  }
  function toggle(id) {
    return {'aria-expanded':open===id,onClick:event=>{
      // WebKit can leave the focus on the document after a tap.
      event.currentTarget.focus({preventScroll:true})
      setOpen(open===id?'':id)
    }}
  }
  function start() {
    close()
    if(member) navigate('/create')
    else signIn()
  }
  function item([id,label,Icon,privatePage]) {
    const content = <><Icon size={18}/>{label}{id==='admin-panel'&&suggestions>0&&<b>{suggestions}</b>}</>
    if(privatePage&&!member) return <button key={id} onClick={()=>{close(); signIn()}}>{content}</button>
    return <Link key={id} to={'/'+id} onClick={()=>close()} aria-current={path===id?'page':undefined}>{content}</Link>
  }
  function menu(label,items) {
    return <div className="hal-menu">
      <div className="menu-head">{label}<button onClick={()=>close(true)} aria-label="Cerrar menú"><X size={20}/></button></div>
      {items.map(item)}
    </div>
  }
  const goHome = ()=>{ close(); home(); window.scrollTo(0,0) }
  return <header className="hal-header" ref={root} onKeyDown={keys}>
    <a className="hal-skip" href="#contenido">Saltar al contenido</a>
    <div className="hal-bar">
      <button onClick={goHome} aria-label="HAL9000 · Inicio"><Brand/></button>
      <nav className="hal-desktop" aria-label="Principal">
        <button data-active={atHome} onClick={goHome}>Inicio</button>
        {groups.map(([id,label,,items])=><div key={id} className="hal-pop">
          <button data-active={inGroup(items)} {...toggle(id)}>{label}<ChevronDown size={14}/></button>
          {open===id&&menu(label,id==='community'&&!session?[...items,contact]:items)}
        </div>)}
        <Link data-active={path==='news'} to="/news" onClick={()=>close()}>Noticias</Link>
      </nav>
      <div className="hal-actions">
        {member&&<Button className="new-review" onClick={start}><Plus size={18}/>Nueva reseña</Button>}
        <ThemeToggle/>
        {member&&<Link className="hal-icon" to="/notifications" onClick={()=>close()} aria-label={unread?'Notificaciones, '+unread+' nuevas':'Notificaciones'}>
          <Bell/>{unread>0&&<i/>}
        </Link>}
        {session ? <div className="hal-pop">
          <button className="hal-avatar" aria-label={'Perfil de '+profile.username} {...toggle('profile')}>
            {profile.avatar_url?<img src={profile.avatar_url} alt="User Avatar"/>:profile.username?.[0]||<UserRound/>}
            {isAdmin&&suggestions>0&&<i/>}
          </button>
          {open==='profile'&&<div className="hal-menu profile-menu">
            <div className="menu-head">{profile.username}<button onClick={()=>close(true)} aria-label="Cerrar menú"><X size={20}/></button></div>
            <small>{isAdmin?'Administrador':member?session.user.email:'Modo de lectura'}</small>
            {member&&item(['notifications','Notificaciones',Bell])}
            {member&&item(['settings','Configurar Perfil',Settings])}
            {item(contact)}
            {isAdmin&&item(['admin-panel','Panel de Admin',Shield])}
            {isAdmin&&import.meta.env.MODE!=='mobile'&&<AndroidDownload key={session.user.id}/>}
            <button onClick={()=>{close();logout()}}><LogOut size={18}/>{member?'Cerrar sesión':'Salir / Iniciar Sesión'}</button>
          </div>}
        </div>:<Button onClick={()=>{close();signIn()}}>Iniciar Sesión</Button>}
      </div>
    </div>
    <nav className="hal-dock" aria-label="Principal móvil">
      <button data-active={atHome} onClick={goHome}><House/>Inicio</button>
      <button data-active={inGroup(explore)} {...toggle('explore')}><Compass/>Explorar</button>
      <button className="dock-create" aria-label="Nueva reseña" onClick={start}><Plus/></button>
      <button data-active={inGroup(library)} {...toggle('library')}><Library/>Mi cine</button>
      <button data-active={inGroup([...community,...games,news,contact])} {...toggle('more')}><Menu/>Más</button>
      {open==='explore'&&menu('Explorar',explore)}
      {open==='library'&&menu('Mi cine',library)}
      {open==='more'&&<div className="hal-menu">
        <div className="menu-head">Comunidad<button aria-label="Cerrar menú" onClick={()=>close(true)}><X/></button></div>
        {[...community,news,contact].map(item)}
        <div className="menu-head">Juegos</div>{games.map(item)}
      </div>}
    </nav>
  </header>
}
