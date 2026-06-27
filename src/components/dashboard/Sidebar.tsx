import { useState } from 'react';
import { NavLink, useLocation } from '@/lib/router';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/store/uiStore';
import { useAuthStore } from '@/store/authStore';
import { useConfig } from '@/store/configStore';
import { LayoutDashboard, Users, GitBranch, DollarSign, Award, ChartBar as BarChart3, Settings, ChevronDown, Shield, X, TrendingUp, ChevronLeft, Boxes, Star, Wallet, UserCog, CreditCard, User } from 'lucide-react';

const rankColors: Record<string, string> = {
  bronze: 'text-amber-600', silver: 'text-slate-400', gold: 'text-yellow-500',
  platinum: 'text-slate-300', diamond: 'text-cyan-400', crown: 'text-yellow-400',
};
const rankLabels: Record<string, string> = {
  bronze: 'Bronce', silver: 'Plata', gold: 'Oro',
  platinum: 'Platino', diamond: 'Diamante', crown: 'Corona',
};

type NavItem = {
  label: string;
  href?: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  children?: NavItem[];
  roles?: string[];
};

// Super admin: full access including config, roles, commissions management
const superAdminNav: NavItem[] = [
  { label: 'Panel Admin', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Usuarios', href: '/dashboard/usuarios', icon: Users },
  {
    label: 'Red MLM', icon: GitBranch,
    children: [
      { label: 'Árbol Genealógico', href: '/dashboard/red', icon: GitBranch },
      { label: 'Gestión Comisiones', href: '/dashboard/admin-comisiones', icon: DollarSign },
      { label: 'Rangos', href: '/dashboard/rangos', icon: Award },
    ]
  },
  { label: 'Mi Plan', href: '/dashboard/mi-plan', icon: CreditCard },
  { label: 'Reportes', href: '/dashboard/reportes', icon: BarChart3 },
  { label: 'Gestión Roles', href: '/dashboard/admin', icon: UserCog },
  { label: 'Configuración', href: '/dashboard/configuracion', icon: Settings },
];

// Admin: most access but no system config
const adminNav: NavItem[] = [
  { label: 'Panel Admin', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Usuarios', href: '/dashboard/usuarios', icon: Users },
  {
    label: 'Red MLM', icon: GitBranch,
    children: [
      { label: 'Árbol Genealógico', href: '/dashboard/red', icon: GitBranch },
      { label: 'Gestión Comisiones', href: '/dashboard/admin-comisiones', icon: DollarSign },
      { label: 'Rangos', href: '/dashboard/rangos', icon: Award },
    ]
  },
  { label: 'Mi Plan', href: '/dashboard/mi-plan', icon: CreditCard },
  { label: 'Reportes', href: '/dashboard/reportes', icon: BarChart3 },
  { label: 'Gestión Roles', href: '/dashboard/admin', icon: UserCog },
];

// Support/Inspector: limited admin
const staffNav: NavItem[] = [
  { label: 'Panel', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Usuarios', href: '/dashboard/usuarios', icon: Users },
  { label: 'Árbol Genealógico', href: '/dashboard/red', icon: GitBranch },
  { label: 'Comisiones', href: '/dashboard/admin-comisiones', icon: DollarSign },
  { label: 'Reportes', href: '/dashboard/reportes', icon: BarChart3 },
];

// Regular user: no admin, no config
const userNav: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  {
    label: 'Mi Red', icon: GitBranch,
    children: [
      { label: 'Árbol Genealógico', href: '/dashboard/red', icon: GitBranch },
      { label: 'Mis Comisiones', href: '/dashboard/comisiones', icon: DollarSign },
      { label: 'Mis Rangos', href: '/dashboard/rangos', icon: Award },
    ]
  },
  {
    label: 'Finanzas', icon: Wallet,
    children: [
      { label: 'Ingresos', href: '/dashboard/reportes', icon: TrendingUp },
      { label: 'Mi Plan', href: '/dashboard/mi-plan', icon: CreditCard },
    ]
  },
  { label: 'Mi Perfil', href: '/dashboard/perfil', icon: User },
];

function getNavForRole(role: string): NavItem[] {
  switch (role) {
    case 'super_admin': return superAdminNav;
    case 'admin': return adminNav;
    case 'inspector':
    case 'support': return staffNav;
    default: return userNav;
  }
}

function NavItems({ items, collapsed, onClick }: { items: NavItem[]; collapsed: boolean; onClick?: () => void }) {
  const location = useLocation();
  const [open, setOpen] = useState<string[]>(items.filter(i => i.children).map(i => i.label));

  return (
    <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5 scrollbar-hide">
      {items.map(item => {
        if (item.children) {
          const isGroupActive = item.children.some(c => c.href && location.pathname === c.href);
          const isOpen = open.includes(item.label);
          return (
            <div key={item.label}>
              <button
                onClick={() => !collapsed && setOpen(p => p.includes(item.label) ? p.filter(x => x !== item.label) : [...p, item.label])}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  isGroupActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <item.icon className="w-[18px] h-[18px] flex-shrink-0" />
                {!collapsed && (
                  <>
                    <span className="flex-1 text-left">{item.label}</span>
                    <ChevronDown className={cn('w-3.5 h-3.5 transition-transform duration-200', isOpen && 'rotate-180')} />
                  </>
                )}
              </button>
              {!collapsed && isOpen && (
                <div className="ml-4 mt-0.5 border-l-2 border-border pl-3 space-y-0.5 pb-1">
                  {item.children.map(child => (
                    <NavLink
                      key={child.href}
                      to={child.href!}
                      end={child.href === '/dashboard'}
                      onClick={onClick}
                      className={({ isActive }) => cn(
                        'flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors',
                        isActive ? 'bg-primary text-white' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                      )}
                    >
                      <child.icon className="w-3.5 h-3.5 flex-shrink-0" />
                      {child.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        }
        return (
          <NavLink
            key={item.href}
            to={item.href!}
            end={item.href === '/dashboard'}
            onClick={onClick}
            className={({ isActive }) => cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
              isActive ? 'bg-primary text-white' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <item.icon className="w-[18px] h-[18px] flex-shrink-0" />
            {!collapsed && (
              <>
                <span className="flex-1">{item.label}</span>
                {item.badge && (
                  <span className="bg-primary text-white text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                    {item.badge}
                  </span>
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}

function UserFooter({ collapsed }: { collapsed: boolean }) {
  const { user } = useAuthStore();
  if (!user) return null;
  const isAdmin = ['super_admin', 'admin'].includes(user.role);
  return (
    <div className="border-t border-border p-3">
      <NavLink to="/dashboard/perfil" className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted transition-colors">
        {user.avatar_url ? (
          <img src={user.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
        ) : (
          <div className="w-8 h-8 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center flex-shrink-0 text-sm font-bold text-primary">
            {user.full_name?.charAt(0) || 'U'}
          </div>
        )}
        {!collapsed && (
          <>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-foreground truncate">{user.full_name}</div>
              <div className="text-xs text-muted-foreground truncate">{user.email}</div>
            </div>
            {isAdmin && (
              <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded font-bold flex-shrink-0">Admin</span>
            )}
          </>
        )}
      </NavLink>
      {!collapsed && user.rank && (
        <div className={cn('mt-1 mx-2 text-xs font-semibold flex items-center gap-1.5', rankColors[user.rank] || 'text-muted-foreground')}>
          <Star className="w-3 h-3" />
          {rankLabels[user.rank] || 'Bronce'}
        </div>
      )}
    </div>
  );
}

export default function Sidebar() {
  const { sidebarCollapsed, toggleSidebar, sidebarOpen, setSidebarOpen } = useUIStore();
  const { user } = useAuthStore();
  const { company } = useConfig();
  const companyName = company.company_name || 'MLM 360';

  const navItems = getNavForRole(user?.role || 'user');
  const isAdmin = user?.role === 'super_admin' || user?.role === 'admin';

  const SidebarContent = ({ collapsed, onClose }: { collapsed: boolean; onClose?: () => void }) => (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 p-4 border-b border-border min-h-[64px] flex-shrink-0">
        <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
          <Boxes className="w-5 h-5 text-white" />
        </div>
        {!collapsed && (
          <div className="flex-1 min-w-0">
            <div className="font-bold text-base text-foreground leading-tight">{companyName}</div>
            <div className="text-xs text-muted-foreground">{isAdmin ? 'Panel Admin' : 'Mi Panel'}</div>
          </div>
        )}
        {onClose ? (
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground ml-auto">
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button onClick={toggleSidebar} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground ml-auto">
            <ChevronLeft className={cn('w-4 h-4 transition-transform duration-200', collapsed && 'rotate-180')} />
          </button>
        )}
      </div>

      {!collapsed && isAdmin && (
        <div className="mx-3 mt-3 flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-lg px-3 py-2">
          <Shield className="w-3.5 h-3.5 text-primary flex-shrink-0" />
          <span className="text-xs font-semibold text-primary">Modo Administrador</span>
        </div>
      )}

      <NavItems items={navItems} collapsed={collapsed} onClick={onClose} />
      <UserFooter collapsed={collapsed} />
    </div>
  );

  return (
    <>
      <aside className={cn(
        'fixed top-0 left-0 h-full bg-card border-r border-border z-50 transition-all duration-300 hidden lg:block',
        sidebarCollapsed ? 'w-[72px]' : 'w-[260px]'
      )}>
        <SidebarContent collapsed={sidebarCollapsed} />
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={cn(
        'fixed top-0 left-0 h-full w-[260px] bg-card border-r border-border z-50 transition-transform duration-300 lg:hidden',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <SidebarContent collapsed={false} onClose={() => setSidebarOpen(false)} />
      </aside>
    </>
  );
}
