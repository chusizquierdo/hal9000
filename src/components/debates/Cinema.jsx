import './debates.css'

function Clapperboard() {
  return <svg aria-hidden="true" viewBox="0 0 56 56" className="w-11 shrink-0 sm:w-14">
    <path fill="currentColor" d="M5 22h46v21a5 5 0 0 1-5 5H23l-11 7v-7h-2a5 5 0 0 1-5-5z"/>
    <g transform="rotate(-14 5 21)">
      <rect x="5" y="12" width="46" height="8" rx="2" fill="currentColor"/>
      <path d="M12 12h7l-6 8H6zm14 0h7l-6 8h-7zm14 0h7l-6 8h-7z" fill="#edb64e"/>
    </g>
    <path fill="#edb64e" d="M6 22h7l6 8h-7zm14 0h7l6 8h-7zm14 0h7l6 8h-7z"/>
    <path stroke="var(--canvas,#fff)" strokeWidth="4" strokeLinecap="round" d="M19 39h.1m9 0h.1m9 0h.1"/>
  </svg>
}

export function DebateTitle({children}) {
  return <div className="flex flex-wrap items-center gap-3 sm:gap-5">
    <h1 className="debate-title flex items-center gap-2 whitespace-nowrap sm:gap-3">
      <Clapperboard />
      <span>Debates <em>de cine</em></span>
    </h1>
    <span aria-hidden="true" className="debate-rule" />
    <div className="flex w-full items-center gap-2 empty:hidden sm:w-auto sm:gap-3 max-lg:has-[select]:w-full">
      {children}
    </div>
  </div>
}

function Seats() {
  return <svg aria-hidden="true" viewBox="0 0 1240 120" preserveAspectRatio="xMidYMax slice"
    className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full sm:h-28">
    <defs>
      <linearGradient id="velvet" x1="0" x2="0.08" y2="1">
        <stop stopColor="#d35b54"/><stop offset=".07" stopColor="#862e3d"/>
        <stop offset=".3" stopColor="#481a32"/><stop offset=".85" stopColor="#090c1d"/>
      </linearGradient>
      <linearGradient id="aisle" x1="0" x2="0" y2="1">
        <stop stopColor="#813140"/><stop offset=".18" stopColor="#44172c"/><stop offset="1" stopColor="#090a15"/>
      </linearGradient>
      <g id="seat">
        <path fill="url(#velvet)" d="M-39 76l-3-54Q-45 0 0 0t42 22l-3 54Z"/>
        <path fill="none" stroke="#1b0e22" opacity=".6" strokeWidth="1.8" d="M-33 65l-2-42Q-36 7 0 7t35 16l-2 42"/>
        <rect x="39" y="36" width="16" height="40" rx="7" fill="url(#aisle)"/>
      </g>
    </defs>
    {[.65,.85,1.1].map((scale,row) => <g key={row} opacity={[.62,.84,1][row]}>
      {Array.from({length:23},(_,i) => {
        const x = (i-11 + (row === 1 ? .5 : 0))*94*scale
        return Math.abs(x) < 680 && <use key={i} href="#seat"
          transform={`translate(${620+x} ${36+row*32-x*x*.000075}) rotate(${-x*.008}) scale(${scale})`} />
      })}
    </g>)}
  </svg>
}

export function EmptyCinema() {
  return <section className="debate-cinema relative isolate overflow-hidden rounded-3xl px-4 pt-12 pb-32 text-center text-white shadow-lg sm:pt-16 sm:pb-40">
    <div aria-hidden="true" className="debate-stars inline-flex items-center gap-3 text-amber-300">★ <span className="text-2xl">★</span> ★</div>
    <h2 className="mt-2 text-[clamp(2rem,6.8vw,4.25rem)] leading-tight">Próximamente</h2>
    <p className="mt-3 text-sm text-blue-100 sm:text-lg">Todavía no hay debates publicados.</p>
    <Seats />
  </section>
}
