import { useLocation, Navigate } from '@/lib/router';
import Sidebar from '@/components/dashboard/Sidebar';
import DashboardHeader from '@/components/dashboard/DashboardHeader';
import { useUIStore } from '@/store/uiStore';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';

import DashboardPage from '@/pages/dashboard/DashboardPage';
import ProfilePage from '@/pages/dashboard/ProfilePage';
import ReportsPage from '@/pages/dashboard/ReportsPage';
import SettingsPage from '@/pages/dashboard/SettingsPage';
import NetworkPage from '@/pages/mlm/NetworkPage';
import CommissionsPage from '@/pages/mlm/CommissionsPage';
import RanksPage from '@/pages/mlm/RanksPage';
import UsersPage from '@/pages/admin/UsersPage';
import AdminPage from '@/pages/admin/AdminPage';
import AdminCommissionsPage from '@/pages/admin/AdminCommissionsPage';
import MyPlanPage from '@/pages/dashboard/MyPlanPage';

function DashboardContent() {
  const { pathname } = useLocation();

  if (pathname === '/dashboard' || pathname === '/dashboard/') return <DashboardPage />;
  if (pathname === '/dashboard/perfil') return <ProfilePage />;
  if (pathname === '/dashboard/reportes') return <ReportsPage />;
  if (pathname === '/dashboard/configuracion') return <SettingsPage />;
  if (pathname === '/dashboard/red') return <NetworkPage />;
  if (pathname === '/dashboard/comisiones') return <CommissionsPage />;
  if (pathname === '/dashboard/rangos') return <RanksPage />;
  if (pathname === '/dashboard/usuarios') return <UsersPage />;
  if (pathname === '/dashboard/admin') return <AdminPage />;
  if (pathname === '/dashboard/admin-comisiones') return <AdminCommissionsPage />;
  if (pathname === '/dashboard/mi-plan') return <MyPlanPage />;
  return <DashboardPage />;
}

export default function DashboardLayout() {
  const { sidebarCollapsed } = useUIStore();
  const { user, loading } = useAuthStore();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" />;

  return (
    <div className="min-h-screen bg-background flex overflow-x-hidden">
      <Sidebar />
      <div className={cn(
        'flex-1 flex flex-col min-h-screen min-w-0 transition-all duration-300',
        sidebarCollapsed ? 'lg:ml-[72px]' : 'lg:ml-[260px]'
      )}>
        <DashboardHeader />
        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">
          <div className="max-w-7xl mx-auto w-full">
            <DashboardContent />
          </div>
        </main>
      </div>
    </div>
  );
}
