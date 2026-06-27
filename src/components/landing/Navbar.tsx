import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from '@/lib/router';
import { Boxes, Menu, X, Sun, Moon, ChevronDown, LogOut, LayoutDashboard, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useThemeStore } from '@/store/themeStore';
import { useAuthStore } from '@/store/authStore';
import { useConfig } from '@/store/configStore';

const navLinks = [
  { href: '/nosotros', label: 'Nosotros' },
  { href: '/planes', label: 'Planes' },
  { href: '/empresa', label: 'Empresa' },
  { href: '/blog', label: 'Blog' },
  { href: '/contacto', label: 'Contacto' },
];

function UserMenu() {
  const { user, signOut } = useAuthStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (!user) return null;

  const initials = (user.full_name || user.email || 'U').split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-xl border border-border hover:bg-muted transition-colors"
      >
        <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center text-xs font-bold text-primary">
          {initials}
        </div>
        <span className="text-sm font-medium text-foreground hidden sm:block max-w-[100px] truncate">
          {user.full_name?.split(' ')[0] || 'Usuario'}
        </span>
        <ChevronDown className={cn('w-3.5 h-3.5 text-muted-foreground transition-transform duration-200', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-56 bg-card border border-border rounded-xl shadow-xl overflow-hidden z-50">
          {/* Header */}
          <div className="px-4 py-3 border-b border-border bg-muted/50">
            <div className="text-sm font-semibold text-foreground truncate">{user.full_name}</div>
            <div className="text-xs text-muted-foreground truncate">{user.email}</div>
          </div>
          {/* Actions */}
          <div className="py-1">
            <button onClick={() => { navigate('/dashboard'); setOpen(false); }}
              className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-muted text-sm text-foreground transition-colors text-left">
              <LayoutDashboard className="w-4 h-4 text-muted-foreground" /> Mi Panel
            </button>
            <button onClick={() => { navigate('/dashboard/perfil'); setOpen(false); }}
              className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-muted text-sm text-foreground transition-colors text-left">
              <User className="w-4 h-4 text-muted-foreground" /> Mi Perfil
            </button>
          </div>
          <div className="py-1 border-t border-border">
            <button onClick={async () => { await signOut(); setOpen(false); }}
              className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-red-500/10 text-sm text-red-500 transition-colors text-left">
              <LogOut className="w-4 h-4" /> Cerrar sesión
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MobileSignOut({ onClose }: { onClose: () => void }) {
  const { signOut } = useAuthStore();
  return (
    <button onClick={async () => { await signOut(); onClose(); }}
      className="flex items-center justify-center w-full px-4 py-3 rounded-xl border border-red-200 text-red-500 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
      <LogOut className="w-4 h-4 mr-2" /> Cerrar sesión
    </button>
  );
}

export default function Navbar() {
  const location = useLocation();
  const { theme, setTheme } = useThemeStore();
  const { user } = useAuthStore();
  const { company } = useConfig();
  const companyName = company.company_name || 'MLM 360';
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isDark = theme === 'dark';
  const isLoggedIn = !!user;

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handler);
    return () => window.removeEventListener('scroll', handler);
  }, []);

  return (
    <>
      <nav className={cn(
        'fixed top-0 left-0 right-0 z-50 transition-all duration-300',
        scrolled ? 'bg-background/95 backdrop-blur-md border-b border-border shadow-sm' : 'bg-transparent'
      )}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 flex-shrink-0">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Boxes className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold text-foreground">{companyName}</span>
          </Link>

          {/* Desktop links */}
          <div className="hidden md:flex items-center gap-0.5 ml-8 flex-1">
            {navLinks.map(link => (
              <Link key={link.href} to={link.href}
                className={cn('px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  location.pathname === link.href ? 'text-primary' : 'text-muted-foreground hover:text-foreground')}>
                {link.label}
              </Link>
            ))}
          </div>

          {/* Right side */}
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => setTheme(isDark ? 'light' : 'dark')}
              className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-muted text-muted-foreground transition-colors"
              aria-label="Toggle theme">
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Auth state */}
            {isLoggedIn ? (
              <div className="hidden md:block">
                <UserMenu />
              </div>
            ) : (
              <Link to="/login"
                className="hidden md:inline-flex items-center px-4 py-2 text-sm font-semibold text-foreground border border-border rounded-lg hover:bg-muted transition-colors">
                Ingresar
              </Link>
            )}

            {/* Mobile hamburger */}
            <button onClick={() => setMobileOpen(v => !v)}
              className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center hover:bg-muted text-foreground transition-colors"
              aria-label="Menu">
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile drawer */}
      <div className={cn('fixed inset-0 z-40 md:hidden transition-all duration-300', mobileOpen ? 'pointer-events-auto' : 'pointer-events-none')}>
        <div className={cn('absolute inset-0 bg-black/40 transition-opacity duration-300', mobileOpen ? 'opacity-100' : 'opacity-0')}
          onClick={() => setMobileOpen(false)} />
        <div className={cn('absolute top-0 right-0 h-full w-72 bg-card border-l border-border shadow-2xl flex flex-col transition-transform duration-300',
          mobileOpen ? 'translate-x-0' : 'translate-x-full')}>
          <div className="flex items-center justify-between p-5 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <Boxes className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-foreground">{companyName}</span>
            </div>
            <button onClick={() => setMobileOpen(false)} className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-muted text-muted-foreground">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* User info if logged in */}
          {isLoggedIn && user && (
            <div className="mx-4 mt-4 p-3 bg-muted/60 rounded-xl flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center text-sm font-bold text-primary flex-shrink-0">
                {(user.full_name || user.email || 'U').split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-foreground truncate">{user.full_name}</div>
                <div className="text-xs text-muted-foreground truncate">{user.email}</div>
              </div>
            </div>
          )}

          <nav className="flex-1 overflow-y-auto p-4 space-y-1 mt-2">
            {navLinks.map(link => (
              <Link key={link.href} to={link.href} onClick={() => setMobileOpen(false)}
                className={cn('flex items-center px-4 py-3 rounded-xl text-sm font-medium transition-colors',
                  location.pathname === link.href ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="p-4 border-t border-border space-y-3">
            {isLoggedIn ? (
              <>
                <Link to="/dashboard" onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center w-full px-4 py-3 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors">
                  Ir al Panel
                </Link>
                <MobileSignOut onClose={() => setMobileOpen(false)} />
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center w-full px-4 py-3 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted transition-colors">
                  Ingresar al sistema
                </Link>
                <Link to="/registro" onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center w-full px-4 py-3 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors">
                  Crear cuenta gratis
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
