import { ReactNode } from 'react';
import { Toaster } from 'sonner';
import { AuthProvider, useAuthStore } from '@/store/authStore';
import { SubscriptionProvider, useSubscription } from '@/store/subscriptionStore';
import { ThemeProvider } from '@/store/themeStore';
import { UIProvider } from '@/store/uiStore';
import { ConfigProvider } from '@/store/configStore';
import { Router, Routes, Route, Navigate } from '@/lib/router';

import LandingPage from '@/pages/landing/LandingPage';
import NosotrosPage from '@/pages/landing/NosotrosPage';
import PreciosPage from '@/pages/landing/PreciosPage';
import EmpresaPage from '@/pages/landing/EmpresaPage';
import ContactoPage from '@/pages/landing/ContactoPage';
import PlanesPage from '@/pages/landing/PlanesPage';
import BlogPage from '@/pages/landing/BlogPage';
import PagoPage from '@/pages/landing/PagoPage';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import DashboardLayout from '@/layouts/DashboardLayout';
import WhatsAppButton from '@/components/WhatsAppButton';
import NotFoundPage from '@/pages/NotFoundPage';
import { useConfig } from '@/store/configStore';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, loading } = useAuthStore();
  const { subscription, loading: subLoading } = useSubscription();

  if (loading || subLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm">Cargando MLM 360...</p>
        </div>
      </div>
    );
  }

  if (!session) return <Navigate to="/login" />;

  // Check if user needs to select a plan
  if (subscription && !subscription.is_active && subscription.needs_payment) {
    return <Navigate to="/planes?select=1" />;
  }

  return <>{children}</>;
}

function AppRoutes() {
  const { loading } = useConfig();
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/nosotros" element={<NosotrosPage />} />
      <Route path="/precios" element={<PreciosPage />} />
      <Route path="/empresa" element={<EmpresaPage />} />
      <Route path="/contacto" element={<ContactoPage />} />
      <Route path="/planes" element={<PlanesPage />} />
      <Route path="/blog" element={<BlogPage />} />
      <Route path="/pago" element={<PagoPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/registro" element={<RegisterPage />} />
      <Route path="/dashboard/*" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ConfigProvider>
        <SubscriptionProvider>
          <UIProvider>
            <Router>
              <AppRoutes />
              <WhatsAppButton />
              <Toaster position="top-right" richColors closeButton toastOptions={{ duration: 4000 }} />
            </Router>
          </UIProvider>
        </SubscriptionProvider>
        </ConfigProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
