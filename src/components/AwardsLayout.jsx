import { ScrollText, Trophy } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom';

const links = [
  { to: '/porras', label: 'Porras' },
  { to: '/oscars', label: 'Histórico de los Óscar' },
];

export default function AwardsLayout() {
  return (
    <>
      <nav aria-label="Secciones de premios" className="awards-sections">
        {links.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to !== '/porras'}
          >
            {to==='/porras'?<Trophy size={18}/>:<ScrollText size={18}/>}{label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
