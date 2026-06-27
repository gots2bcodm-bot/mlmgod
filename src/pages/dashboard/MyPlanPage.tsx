import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import { useConfig, formatPrice } from '@/store/configStore';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { CreditCard, CircleCheck as CheckCircle, X, Loader as Loader2, Calendar, DollarSign, TriangleAlert as AlertTriangle } from 'lucide-react';
import { Link } from '@/lib/router';

export default function MyPlanPage() {
  const { user, fetchProfile } = useAuthStore();
  const { plans, currency, currencySymbol, exchangeRate } = useConfig();
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState<any>(null);
  const [changing, setChanging] = useState(false);
  const [showCancel, setShowCancel] = useState(false);

  const sortedPlans = [...plans].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  const currentPlanSlug = (user as any)?.plan || 'free';
  const currentPlan = sortedPlans.find(p => p.slug === currentPlanSlug);

  useEffect(() => {
    async function fetchSub() {
      if (!user) return;
      const { data } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      setSubscription(data);
      setLoading(false);
    }
    fetchSub();
  }, [user]);

  const changePlan = async (planSlug: string) => {
    if (!user) return;
    setChanging(true);
    const { error } = await supabase
      .from('profiles')
      .update({ plan: planSlug, updated_at: new Date().toISOString() })
      .eq('id', user.id);
    if (error) {
      toast.error('Error al cambiar de plan');
    } else {
      toast.success('Plan actualizado correctamente');
      await fetchProfile(user.id);
    }
    setChanging(false);
  };

  const cancelPlan = async () => {
    if (!user) return;
    setChanging(true);
    const freePlan = sortedPlans.find(p => p.is_free || p.price === 0);
    const targetSlug = freePlan?.slug || 'free';
    const { error } = await supabase
      .from('profiles')
      .update({ plan: targetSlug, updated_at: new Date().toISOString() })
      .eq('id', user.id);
    if (error) {
      toast.error('Error al cancelar el plan');
    } else {
      toast.success('Plan cancelado. Tu cuenta ahora es gratuita.');
      await fetchProfile(user.id);
      setShowCancel(false);
    }
    setChanging(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Mi Plan</h1>
        <p className="text-muted-foreground text-sm mt-1">Gestiona tu suscripción y plan actual.</p>
      </div>

      {/* Current plan card */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-bold text-foreground">Plan Actual</h3>
            </div>
            <div className="text-2xl font-bold text-foreground mb-1">{currentPlan?.name || currentPlanSlug}</div>
            {currentPlan?.description && <p className="text-sm text-muted-foreground">{currentPlan.description}</p>}
            <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <DollarSign className="w-4 h-4" />
                {currentPlan?.is_free || currentPlan?.price === 0 ? 'Gratis' : formatPrice(currentPlan?.price || 0, currency, currencySymbol, exchangeRate) + '/mes'}
              </span>
              {subscription?.current_period_end && (
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  Renueva: {new Date(subscription.current_period_end).toLocaleDateString('es-PE')}
                </span>
              )}
            </div>
          </div>
          {!(currentPlan?.is_free || currentPlan?.price === 0) && (
            <button onClick={() => setShowCancel(true)}
              className="flex items-center gap-2 px-4 py-2 border border-red-200 text-red-500 rounded-lg text-sm font-medium hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
              <X className="w-4 h-4" /> Cancelar plan
            </button>
          )}
        </div>

        {currentPlan?.features && currentPlan.features.length > 0 && (
          <div className="mt-5 pt-5 border-t border-border">
            <h4 className="text-sm font-semibold text-foreground mb-3">Características incluidas</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {currentPlan.features.map((f: string) => (
                <div key={f} className="flex items-center gap-2 text-sm text-foreground">
                  <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" /> {f}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Cancel confirmation */}
      {showCancel && (
        <div className="bg-red-500/5 border border-red-500/30 rounded-xl p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h4 className="text-sm font-semibold text-foreground mb-1">¿Cancelar plan?</h4>
              <p className="text-sm text-muted-foreground mb-4">
                Al cancelar, tu cuenta pasará al plan gratuito. Perderás las características premium al final del período actual.
              </p>
              <div className="flex gap-2">
                <button onClick={cancelPlan} disabled={changing}
                  className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors disabled:opacity-50">
                  {changing ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                  Sí, cancelar
                </button>
                <button onClick={() => setShowCancel(false)}
                  className="px-4 py-2 border border-border rounded-lg text-sm font-medium text-foreground hover:bg-muted transition-colors">
                  No, mantener
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Available plans */}
      <div>
        <h3 className="text-lg font-bold text-foreground mb-4">Cambiar de plan</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedPlans.map(plan => {
            const isCurrent = plan.slug === currentPlanSlug;
            const isFree = plan.is_free || plan.price === 0;
            const isUpgrade = (plan.sort_order || 0) > (currentPlan?.sort_order || 0);
            return (
              <div key={plan.id} className={cn('bg-card border-2 rounded-xl p-5 flex flex-col',
                isCurrent ? 'border-primary' : 'border-border')}>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-lg font-bold text-foreground">{plan.name}</h4>
                  {isCurrent && <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-green-500/10 text-green-600">Actual</span>}
                </div>
                <div className="text-2xl font-bold text-foreground mb-3">
                  {isFree ? 'Gratis' : formatPrice(plan.price, currency, currencySymbol, exchangeRate)}
                  {!isFree && <span className="text-sm font-normal text-muted-foreground">/mes</span>}
                </div>
                <ul className="space-y-1.5 flex-1 mb-4">
                  {plan.features?.slice(0, 4).map((f: string) => (
                    <li key={f} className="flex items-center gap-1.5 text-xs text-foreground">
                      <CheckCircle className="w-3 h-3 text-green-500 flex-shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
                {isCurrent ? (
                  <div className="w-full text-center py-2.5 text-sm font-medium text-green-600 bg-green-500/10 rounded-lg">
                    Tu plan actual
                  </div>
                ) : isFree ? (
                  <button onClick={() => changePlan(plan.slug)} disabled={changing}
                    className="w-full py-2.5 border border-border rounded-lg text-sm font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-50">
                    Cambiar a este plan
                  </button>
                ) : (
                  <Link to="/pago" state={{ planId: plan.slug }}
                    className="w-full py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors text-center">
                    {isUpgrade ? 'Mejorar plan' : 'Cambiar plan'}
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
