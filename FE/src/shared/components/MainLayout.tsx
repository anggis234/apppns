import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/shared/store/useAuthStore';
import { Button } from './Button';
import { Logo } from './Logo';

export function MainLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
    setMobileOpen(false);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center">
            <Logo subtitle="Tryout & Bimbel" />
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              Beranda
            </NavLink>
            <NavLink to="/program" className={navLinkClass}>
              Program Tryout
            </NavLink>
            <NavLink to="/materi" className={navLinkClass}>
              Materi Belajar
            </NavLink>
            <NavLink to="/artikel" className={navLinkClass}>
              Artikel & Info
            </NavLink>
            {isAuthenticated && user?.role === 'participant' && (
              <NavLink to="/dashboard" className={navLinkClass}>
                Paket Saya
              </NavLink>
            )}
            {isAuthenticated && user?.role === 'admin' && (
              <NavLink to="/admin" className={navLinkClass}>
                Panel Admin
              </NavLink>
            )}
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            {isAuthenticated && user ? (
              <>
                <Link
                  to={user.role === 'admin' ? '/admin' : '/profil'}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  {user.role === 'admin' ? (
                    <ShieldCheck className="h-4 w-4 text-blue-600" />
                  ) : (
                    <UserIcon className="h-4 w-4 text-blue-600" />
                  )}
                  <span className="max-w-[140px] truncate">{user.full_name}</span>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  leftIcon={<LogOut className="h-4 w-4" />}
                >
                  Keluar
                </Button>
              </>
            ) : (
              <>
                <Link to="/masuk">
                  <Button variant="outline" size="sm">
                    Masuk
                  </Button>
                </Link>
                <Link to="/daftar">
                  <Button size="sm">Daftar Gratis</Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-1">
              <NavLink to="/" end className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Beranda
              </NavLink>
              <NavLink to="/program" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Program Tryout
              </NavLink>
              <NavLink to="/materi" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Materi Belajar
              </NavLink>
              <NavLink to="/artikel" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Artikel & Info
              </NavLink>
              {isAuthenticated && user?.role === 'participant' && (
                <>
                  <NavLink
                    to="/dashboard"
                    className={navLinkClass}
                    onClick={() => setMobileOpen(false)}
                  >
                    <span className="inline-flex items-center gap-2">
                      <BookOpen className="h-4 w-4" /> Paket Saya
                    </span>
                  </NavLink>
                  <NavLink
                    to="/profil"
                    className={navLinkClass}
                    onClick={() => setMobileOpen(false)}
                  >
                    <span className="inline-flex items-center gap-2">
                      <UserIcon className="h-4 w-4" /> Profil
                    </span>
                  </NavLink>
                </>
              )}
              {isAuthenticated && user?.role === 'admin' && (
                <NavLink
                  to="/admin"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  <span className="inline-flex items-center gap-2">
                    <LayoutDashboard className="h-4 w-4" /> Panel Admin
                  </span>
                </NavLink>
              )}
            </div>
            <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
              {isAuthenticated ? (
                <Button variant="outline" onClick={handleLogout} className="w-full">
                  Keluar ({user?.full_name})
                </Button>
              ) : (
                <>
                  <Link to="/masuk" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" className="w-full">
                      Masuk
                    </Button>
                  </Link>
                  <Link to="/daftar" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full">Daftar Gratis</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 font-semibold text-slate-800">
            <Logo size="sm" showText={false} />
            <span>Jadi Negri — Platform Tryout & Bimbel Seleksi Nasional</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/program" className="hover:text-blue-600">
              Katalog Paket
            </Link>
            <Link to="/artikel" className="hover:text-blue-600">
              Artikel & Jadwal
            </Link>
            <span>© {new Date().getFullYear()} Jadi Negri</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

