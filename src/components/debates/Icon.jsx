const paths = {
  movie: 'M3 4h18v16H3z M7 4v16 M17 4v16 M3 9h4m10 0h4M3 15h4m10 0h4M7 12h10',
  tv: 'M4 5h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M8 21h8',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0z M4 21a8 7 0 0 1 16 0',
  chat: 'M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-8l-6 4v-5a3 3 0 0 1-1-2V7a3 3 0 0 1 3-3z M8 9h8 M8 13h5',
  votes: 'M3 5h11v3H3z M3 11h18v3H3z M3 17h7v3H3z',
  refresh: 'M20 5v5h-5 M20 10a8.3 8.3 0 1 0-1.6 7',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0z M15 15l6 6',
  arrow: 'M6 18 18 6M7 6h11v11',
  plus: 'M5 12h14M12 5v14',
  send: 'M3 4l18 8-18 8 3-8-3-8z M6 12h15',
}

export default function Icon({ name, size = 18 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
    <path d={paths[name]} />
  </svg>
}
