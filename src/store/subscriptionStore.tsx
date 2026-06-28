import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';

interface SubscriptionStatus {
  success: boolean;
  status: string;
  is_active: boolean;
  needs_payment: boolean;
  plan_slug: string;
  plan_name: string;
  is_free: boolean;
  period_end: string | null;
  cancel_at_end: boolean;
}

interface SubscriptionState {
  subscription: SubscriptionStatus | null;
  loading: boolean;
  refresh: () => Promise<void>;
  activatePlan: (planSlug: string, gateway: string, transactionId?: string, amount?: number, currency?: string) => Promise<{ success: boolean; error?: string }>;
  cancelSubscription: (immediately?: boolean) => Promise<{ success: boolean; error?: string }>;
}

const SubscriptionContext = createContext<SubscriptionState>({
  subscription: null,
  loading: true,
  refresh: async () => {},
  activatePlan: async () => ({ success: false }),
  cancelSubscription: async () => ({ success: false }),
});

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuthStore();
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user?.id || !isSupabaseConfigured) {
      setSubscription(null);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.rpc('check_subscription_status', {
        p_user_id: user.id
      });

      if (error) {
        console.error('Error checking subscription:', error);
        setSubscription(null);
      } else if (data) {
        setSubscription(data as SubscriptionStatus);
      }
    } catch (err) {
      console.error('Error refreshing subscription:', err);
      setSubscription(null);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (user?.id) {
      setLoading(true);
      refresh();
    } else {
      setSubscription(null);
      setLoading(false);
    }
  }, [user?.id, refresh]);

  const activatePlan = useCallback(async (
    planSlug: string,
    gateway: string,
    transactionId?: string,
    amount?: number,
    currency?: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!user?.id) {
      return { success: false, error: 'Usuario no autenticado' };
    }

    try {
      const { data, error } = await supabase.rpc('activate_user_plan', {
        p_user_id: user.id,
        p_plan_slug: planSlug,
        p_gateway: gateway,
        p_transaction_id: transactionId || null,
        p_amount: amount || null,
        p_currency: currency || 'PEN'
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data && !data.success) {
        return { success: false, error: data.error };
      }

      await refresh();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error al activar el plan' };
    }
  }, [user?.id, refresh]);

  const cancelSubscription = useCallback(async (immediately = false): Promise<{ success: boolean; error?: string }> => {
    if (!user?.id) {
      return { success: false, error: 'Usuario no autenticado' };
    }

    try {
      const { data, error } = await supabase.rpc('cancel_user_subscription', {
        p_user_id: user.id,
        p_immediately: immediately
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data && !data.success) {
        return { success: false, error: data.error };
      }

      await refresh();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error al cancelar la suscripcion' };
    }
  }, [user?.id, refresh]);

  return (
    <SubscriptionContext.Provider value={{ subscription, loading, refresh, activatePlan, cancelSubscription }}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  return useContext(SubscriptionContext);
}
