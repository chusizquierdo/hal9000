export default function ChristmasBanner() {
  return (
    <div className="relative mx-2 mb-6 flex h-24 items-center overflow-hidden rounded-2xl bg-linear-to-r from-[#081631] via-[#103565] to-[#176281] px-4 text-white shadow-sm sm:mx-4 sm:h-32 sm:px-9">
      <svg aria-hidden="true" viewBox="0 0 560 128" className="pointer-events-none absolute right-0 h-full">
        <defs>
          <linearGradient id="winter-fade">
            <stop stopColor="white" stopOpacity="0" />
            <stop offset="1" stopColor="white" />
          </linearGradient>
          <radialGradient id="hal-glass" cx=".35" cy=".25" r=".78">
            <stop stopColor="#6487a7" />
            <stop offset=".46" stopColor="#152843" />
            <stop offset=".9" stopColor="#030919" />
            <stop offset="1" stopColor="#5084a3" />
          </radialGradient>
          <radialGradient id="hal-light">
            <stop stopColor="#fff8b6" />
            <stop offset=".17" stopColor="#ffba36" />
            <stop offset=".34" stopColor="#ff2712" />
            <stop offset=".7" stopColor="#ad0013" />
            <stop offset="1" stopColor="#58031b" />
          </radialGradient>
          <path id="fir" d="M0 0l-10 21h5l-11 17h7l-14 21h46L9 38h7L5 21h5Z" />
          <path id="spark" fill="#ffe5a0" d="M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9" />
        </defs>
        <g className="hidden sm:block">
          <path fill="url(#winter-fade)" opacity=".55" d="M0 128Q155 122 238 96T420 97L560 55V128Z" />
          {[185,220,254,286,312,360,394,422,542].map((x,i) => (
            <use key={x} href="#fir" fill={i%2 ? '#0c3851' : '#14546a'}
              transform={`translate(${x} ${78-i%3*13}) scale(${.8+i%3*.25})`} />
          ))}
          <path fill="url(#winter-fade)" d="M0 128Q180 80 325 109T560 94V128Z" />
          <use href="#spark" x="195" y="52" />
          <use href="#spark" x="309" y="23" />
          <use href="#spark" x="405" y="42" />
          {Array.from({length:42},(_,i)=>(
            <circle key={i} cx={100+i*11} cy={8+(i*i*17)%94} r={i%3===0?1.8:1} fill="white" opacity=".72" />
          ))}
        </g>
        <g transform="translate(485 72)">
          <path stroke="#ffd681" strokeWidth="2" d="M0-72V-39" />
          <path fill="none" stroke="#ffd681" strokeWidth="2" d="M0-40Q-32-66 0-48Q32-66 0-40" />
          <rect x="-9" y="-44" width="18" height="10" rx="3" fill="#ffda91" />
          <circle r="37" fill="url(#hal-glass)" stroke="#ffdfa1" strokeWidth="2" />
          <circle r="23" fill="#070e1c" stroke="#62748a" />
          <circle r="17" fill="url(#hal-light)" />
          <path d="M-25-14Q-19-26-6-28" fill="none" stroke="white" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
          <use href="#spark" x="48" y="-29" />
          <use href="#spark" x="-47" y="23" />
        </g>
      </svg>
      <div className="relative max-w-[65%]">
        <p className="text-xl font-black tracking-tight sm:text-3xl">¡Felices fiestas!</p>
        <p className="mt-1 text-xs text-blue-100 sm:text-base">Esta Navidad, el sofá es tu sala de cine.</p>
      </div>
    </div>
  )
}
