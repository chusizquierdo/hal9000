import { NavLink, Outlet } from 'react-router-dom';

const links = [
  { to: '/porras', label: 'Porras' },
  { to: '/oscars', label: 'Histórico de los Óscar' },
];

export default function AwardsLayout() {
  return (
    <>
      <nav aria-label="Secciones de premios" className="mb-5 flex flex-wrap gap-2">
        {links.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to !== '/porras'}
            className={({ isActive }) =>
              'rounded-lg border px-3 py-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 ' +
              (isActive
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-gray-200 bg-white text-gray-800 hover:border-blue-500')
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
