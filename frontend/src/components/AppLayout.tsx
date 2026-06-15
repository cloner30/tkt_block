import { useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import StatusBadge from './StatusBadge';

const baseNavItems = [
  { to: '/', label: 'Dashboard' },
  { to: '/blocks/add', label: 'Add Block' },
  { to: '/agents', label: 'Agents' },
  { to: '/airlines', label: 'Airlines' },
  { to: '/allocations', label: 'Allocations' },
];

const adminNavItems = [
  { to: '/users', label: 'Users' },
  { to: '/audit', label: 'Audit Log' },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems =
    user?.role === 'ADMIN' ? [...baseNavItems, ...adminNavItems] : baseNavItems;

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/login');
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-primary text-white shadow-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-14 sm:h-16">
            <h1 className="text-base sm:text-lg font-semibold tracking-wide truncate pr-2">
              Ticket Block Management
            </h1>

            <nav className="hidden lg:flex items-center gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `px-3 py-2 rounded text-sm transition-colors whitespace-nowrap ${
                      isActive ? 'bg-accent text-white' : 'hover:bg-white/10'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="hidden lg:flex items-center gap-3 text-sm shrink-0">
              <span className="opacity-80">{user?.username}</span>
              {user?.role && <StatusBadge status={user.role} />}
              <Link
                to="/change-password"
                className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 transition-colors"
              >
                Password
              </Link>
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 transition-colors"
              >
                Logout
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="lg:hidden p-2 rounded hover:bg-white/10 transition-colors"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? (
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="lg:hidden border-t border-white/10 bg-primary">
            <nav className="max-w-7xl mx-auto px-4 py-3 flex flex-col gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    `px-4 py-3 rounded text-sm transition-colors ${
                      isActive ? 'bg-accent text-white' : 'hover:bg-white/10'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="border-t border-white/10 mt-2 pt-3 flex items-center justify-between px-4">
                <div className="flex items-center gap-2">
                  <span className="text-sm opacity-80">{user?.username}</span>
                  {user?.role && <StatusBadge status={user.role} />}
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to="/change-password"
                    onClick={closeMenu}
                    className="px-4 py-2 rounded bg-white/10 hover:bg-white/20 text-sm transition-colors"
                  >
                    Password
                  </Link>
                  <button
                  onClick={handleLogout}
                  className="px-4 py-2 rounded bg-white/10 hover:bg-white/20 text-sm transition-colors"
                >
                  Logout
                </button>
                </div>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-6">
        <Outlet />
      </main>
    </div>
  );
}
