import { useState, useEffect, useMemo } from 'react';
import { CircleCheck as CheckCircle, CreditCard, Smartphone, Lock, ArrowLeft, DollarSign, TriangleAlert as AlertTriangle, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNavigate, useSearchParams, Link } from '@/lib/router';
import { toast } from 'sonner';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { useConfig, formatPrice } from '@/store/configStore';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';

type Currency = 'PEN' | 'USD';

interface DBGateway {
  id: string;
  slug: string;
  name: string;
  logo: string;
  currency: string;
  is_active: boolean;
  credentials: Record<string, string>;
  test_mode: boolean;
  description: string;
}

function gatewayHasCredentials(g: DBGateway): boolean {
  if (!g.credentials) return false;
  return Object.values(g.credentials).some(v => v && v.trim() !== '');
}

export default function PagoPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, fetchProfile } = useAuthStore();
  const { plans, currency: systemCurrency, currencySymbol, exchangeRate } = useConfig();
  const [currency, setCurrency] = useState<Currency>(systemCurrency as Currency);
  const [gateways, setGateways] = useState<DBGateway[]>([]);
  const [selectedGateway, setSelectedGateway] = useState<string>('');
  const [selectedPlan, setSelectedPlan] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [cardData, setCardData] = useState({ number: '', expiry: '', cvv: '', name: '' });

  useEffect(() => {
    const planParam = searchParams.get('plan');
    if (planParam) setSelectedPlan(planParam);
    // Also check sessionStorage state (from Link with state)
    const stateStr = sessionStorage.getItem('router-state-/pago');
    if (stateStr) {
      try {
        const state = JSON.parse(stateStr);
        if (state.planId && !planParam) setSelectedPlan(state.planId);
        sessionStorage.removeItem('router-state-/pago');
      } catch { /* ignore */ }
    }
  }, [searchParams]);

  const [allPlans, setAllPlans] = useState<any[]>([]);
  const paidPlans = useMemo(() => {
    const source = allPlans.length > 0 ? allPlans : plans;
    return source.filter(p => !p.is_free && Number(p.price) > 0);
  }, [allPlans, plans]);
  const plan = paidPlans.find(p => p.slug === selectedPlan) || paidPlans[0];

  useEffect(() => {
    supabase.from('plans').select('*').order('sort_order').then(({ data }) => {
      if (data) setAllPlans(data);
    });
  }, []);

  useEffect(() => {
    supabase.from('payment_gateways').select('*').eq('is_active', true).then(({ data }) => {
      if (data && data.length > 0) {
        setGateways(data as DBGateway[]);
        const first = data.find((g: any) => g.currency === currency && gatewayHasCredentials(g as DBGateway));
        if (first) setSelectedGateway(first.id);
        else if (data[0]) setSelectedGateway(data[0].id);
      }
    });
  }, []);

  const availableGateways = gateways.filter(g => g.currency === currency);
  const configuredGateways = availableGateways.filter(g => gatewayHasCredentials(g));
  const hasConfiguredGateway = configuredGateways.length > 0;

  useEffect(() => {
    if (availableGateways.length > 0 && !availableGateways.find(g => g.id === selectedGateway)) {
      const first = availableGateways.find(g => gatewayHasCredentials(g)) || availableGateways[0];
      if (first) setSelectedGateway(first.id);
    }
  }, [currency, gateways]);

  if (!plan) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="pt-16 flex items-center justify-center h-96">
          <p className="text-muted-foreground">No hay planes disponibles.</p>
        </div>
        <Footer />
      </div>
    );
  }

  const displayPrice = formatPrice(plan.price, currency, currencySymbol, exchangeRate);
  const selectedGatewayObj = gateways.find(g => g.id === selectedGateway);
  const isYape = selectedGatewayObj?.slug === 'yape';
  const isPayPal = selectedGatewayObj?.slug === 'paypal';
  const needsCard = !isYape && !isPayPal;

  const handleCurrencyChange = (c: Currency) => {
    setCurrency(c);
    const first = gateways.find(g => g.currency === c && g.is_active && gatewayHasCredentials(g));
    if (first) setSelectedGateway(first.id);
    else {
      const fallback = gateways.find(g => g.currency === c && g.is_active);
      if (fallback) setSelectedGateway(fallback.id);
    }
  };

  const formatCardNumber = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(.{4})/g, '$1 ').trim();
  };

  const formatExpiry = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 4);
    if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return digits;
  };

  const handlePay = async () => {
    if (!selectedGatewayObj) {
      toast.error('Selecciona un método de pago');
      return;
    }
    if (!plan) {
      toast.error('Selecciona un plan');
      return;
    }

    // Check if gateway has real credentials
    if (!gatewayHasCredentials(selectedGatewayObj)) {
      toast.error('Este método de pago aún no está configurado. Contacta al administrador.');
      return;
    }

    if (needsCard) {
      if (!cardData.number || !cardData.expiry || !cardData.cvv || !cardData.name) {
        toast.error('Completa todos los campos de la tarjeta');
        return;
      }
      const cleanNumber = cardData.number.replace(/\s/g, '');
      if (cleanNumber.length < 13) {
        toast.error('Número de tarjeta inválido');
        return;
      }
    }

    setLoading(true);
    toast.info(`Procesando pago con ${selectedGatewayObj.name}...`);

    try {
      // Call edge function for payment processing
      const { data: payResult, error: payError } = await supabase.functions.invoke('process-payment', {
        body: {
          gateway: selectedGatewayObj.slug,
          plan_slug: plan.slug,
          plan_price: plan.price,
          currency,
          user_id: user?.id || null,
          card: needsCard ? {
            number: cardData.number.replace(/\s/g, ''),
            expiry: cardData.expiry,
            cvv: cardData.cvv,
            name: cardData.name,
          } : null,
        },
      });

      if (payError || !payResult?.success) {
        toast.error(payResult?.error || 'Error al procesar el pago. Verifica tus datos.');
        setLoading(false);
        return;
      }

      // Payment successful — update user plan
      if (user?.id) {
        await supabase.from('profiles')
          .update({ plan: plan.slug, updated_at: new Date().toISOString() })
          .eq('id', user.id);
        // Create subscription record
        const now = new Date();
        const nextMonth = new Date(now);
        nextMonth.setMonth(nextMonth.getMonth() + 1);
        await supabase.from('subscriptions').upsert({
          user_id: user.id,
          plan_slug: plan.slug,
          status: 'active',
          current_period_start: now.toISOString(),
          current_period_end: nextMonth.toISOString(),
          gateway: selectedGatewayObj.slug,
          amount: plan.price,
          currency,
          updated_at: now.toISOString(),
        }, { onConflict: 'user_id' });
        await fetchProfile(user.id);
        toast.success(`¡Pago exitoso! Tu plan ahora es ${plan.name}.`);
        navigate('/dashboard');
      } else {
        toast.success(`¡Pago exitoso!`);
        navigate(`/registro?plan=${plan.slug}`);
      }
    } catch {
      toast.error('Error de conexión. Intenta nuevamente.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <button onClick={() => navigate('/planes')} className="flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm mb-8 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Volver a planes
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left: Payment form */}
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-bold text-foreground mb-1">Completar pago</h1>
                <p className="text-muted-foreground text-sm">Elige tu moneda y método de pago preferido.</p>
              </div>

              {/* Plan selector */}
              <div className="bg-card border border-border rounded-xl p-4">
                <label className="block text-sm font-medium text-foreground mb-2">Plan seleccionado</label>
                <div className="grid grid-cols-3 gap-2">
                  {paidPlans.map(p => (
                    <button
                      key={p.id}
                      onClick={() => setSelectedPlan(p.slug)}
                      className={cn(
                        'p-2.5 rounded-lg border-2 text-xs font-semibold transition-all',
                        selectedPlan === p.slug ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-muted-foreground'
                      )}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Currency selector */}
              <div className="bg-card border border-border rounded-xl p-4">
                <label className="block text-sm font-medium text-foreground mb-2">Moneda de pago</label>
                <div className="grid grid-cols-2 gap-3">
                  {(['PEN', 'USD'] as Currency[]).map(c => (
                    <button
                      key={c}
                      onClick={() => handleCurrencyChange(c)}
                      className={cn(
                        'flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left',
                        currency === c ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground'
                      )}
                    >
                      <span className="text-xl">{c === 'PEN' ? '🇵🇪' : '🇺🇸'}</span>
                      <div>
                        <div className={cn('text-sm font-bold', currency === c ? 'text-primary' : 'text-foreground')}>{c}</div>
                        <div className="text-xs text-muted-foreground">{c === 'PEN' ? 'Sol peruano' : 'Dólar USD'}</div>
                      </div>
                    </button>
                  ))}
                </div>
                {currency === 'USD' && (
                  <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                    <DollarSign className="w-3 h-3" />
                    Tipo de cambio referencial: {currencySymbol} {exchangeRate} = USD 1.00
                  </p>
                )}
              </div>

              {/* Gateway selection */}
              {availableGateways.length > 0 ? (
                <div className="bg-card border border-border rounded-xl p-4">
                  <label className="block text-sm font-medium text-foreground mb-3">Método de pago</label>
                  <div className="space-y-2">
                    {availableGateways.map(g => {
                      const configured = gatewayHasCredentials(g);
                      return (
                        <button
                          key={g.id}
                          onClick={() => setSelectedGateway(g.id)}
                          disabled={!configured}
                          className={cn(
                            'w-full flex items-center gap-4 p-3.5 rounded-xl border-2 transition-all text-left',
                            !configured && 'opacity-50 cursor-not-allowed',
                            selectedGateway === g.id ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground/50'
                          )}
                        >
                          <span className="text-2xl">{g.logo}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={cn('text-sm font-semibold', selectedGateway === g.id ? 'text-primary' : 'text-foreground')}>{g.name}</span>
                              {!configured && <span className="text-xs bg-yellow-500/10 text-yellow-600 px-1.5 py-0.5 rounded">Sin configurar</span>}
                              {g.test_mode && configured && <span className="text-xs bg-blue-500/10 text-blue-600 px-1.5 py-0.5 rounded">Modo prueba</span>}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{g.description}</div>
                          </div>
                          <div className={cn(
                            'w-4 h-4 rounded-full border-2 flex-shrink-0',
                            selectedGateway === g.id ? 'border-primary bg-primary' : 'border-muted-foreground/40'
                          )}>
                            {selectedGateway === g.id && <div className="w-full h-full rounded-full bg-white scale-[0.4]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {!hasConfiguredGateway && (
                    <div className="mt-3 flex items-start gap-2 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
                      <AlertTriangle className="w-4 h-4 text-yellow-600 flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-yellow-700 dark:text-yellow-300">
                        Las pasarelas de pago no tienen credenciales configuradas aún. El administrador debe configurarlas en el panel de administración.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4">
                  <p className="text-sm text-yellow-700 dark:text-yellow-300">No hay métodos de pago disponibles para {currency}. Contacta al administrador.</p>
                </div>
              )}

              {/* Yape instructions */}
              {isYape && selectedGatewayObj && gatewayHasCredentials(selectedGatewayObj) && (
                <div className="bg-card border border-border rounded-xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-primary" />
                    <span className="text-sm font-semibold text-foreground">Instrucciones de pago</span>
                  </div>
                  <ol className="space-y-2 text-sm text-muted-foreground list-decimal list-inside">
                    <li>Abre tu app Yape o Plin</li>
                    <li>Yapeamos al número: <strong className="text-foreground">{selectedGatewayObj.credentials.phone_number || '---'}</strong></li>
                    <li>Monto: <strong className="text-foreground">{displayPrice}</strong></li>
                    <li>En el concepto escribe tu nombre y email</li>
                    <li>Envía el comprobante al WhatsApp del administrador</li>
                  </ol>
                </div>
              )}

              {/* PayPal button placeholder */}
              {isPayPal && selectedGatewayObj && gatewayHasCredentials(selectedGatewayObj) && (
                <div className="bg-card border border-border rounded-xl p-5 text-center">
                  <p className="text-sm text-muted-foreground mb-3">Serás redirigido a PayPal para completar tu pago de forma segura.</p>
                  <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                    <ExternalLink className="w-3 h-3" /> Redirección segura a PayPal
                  </div>
                </div>
              )}

              {/* Card form */}
              {needsCard && selectedGatewayObj && gatewayHasCredentials(selectedGatewayObj) && (
                <div className="bg-card border border-border rounded-xl p-5 space-y-4">
                  <div className="flex items-center gap-2 mb-1">
                    <CreditCard className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-semibold text-foreground">Datos de la tarjeta</span>
                    <div className="ml-auto flex gap-1">
                      {['VISA', 'MC', 'AMEX'].map(b => <span key={b} className="text-xs bg-muted px-1.5 py-0.5 rounded font-bold text-muted-foreground">{b}</span>)}
                    </div>
                  </div>
                  {selectedGatewayObj.test_mode && (
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-2.5">
                      <p className="text-xs text-blue-600 dark:text-blue-400">
                        Modo prueba activo. Usa tarjeta de prueba: <strong>4111 1111 1111 1111</strong>, venc. 12/26, CVV 123.
                      </p>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1">Titular de la tarjeta</label>
                    <input type="text" placeholder="JUAN PÉREZ GARCÍA" value={cardData.name}
                      onChange={e => setCardData({ ...cardData, name: e.target.value.toUpperCase() })}
                      className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-foreground text-sm outline-none focus:border-primary transition-colors placeholder:text-muted-foreground" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1">Número de tarjeta</label>
                    <div className="relative">
                      <input type="text" placeholder="1234 5678 9012 3456" value={cardData.number}
                        onChange={e => setCardData({ ...cardData, number: formatCardNumber(e.target.value) })}
                        maxLength={19}
                        className="w-full pl-3 pr-10 py-2.5 bg-muted border border-border rounded-lg text-foreground text-sm outline-none focus:border-primary transition-colors placeholder:text-muted-foreground font-mono" />
                      <CreditCard className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-foreground mb-1">Vencimiento</label>
                      <input type="text" placeholder="MM/AA" value={cardData.expiry}
                        onChange={e => setCardData({ ...cardData, expiry: formatExpiry(e.target.value) })}
                        maxLength={5}
                        className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-foreground text-sm outline-none focus:border-primary transition-colors placeholder:text-muted-foreground font-mono" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-foreground mb-1">CVV</label>
                      <input type="password" placeholder="•••" value={cardData.cvv}
                        onChange={e => setCardData({ ...cardData, cvv: e.target.value.slice(0, 4) })}
                        maxLength={4}
                        className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-foreground text-sm outline-none focus:border-primary transition-colors placeholder:text-muted-foreground font-mono" />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Order summary */}
            <div>
              <div className="bg-card border border-border rounded-2xl p-6 sticky top-24">
                <h2 className="text-lg font-bold text-foreground mb-5">Resumen del pedido</h2>

                <div className="bg-muted/50 rounded-xl p-4 mb-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-foreground">Plan {plan.name}</span>
                    <span className="text-sm font-bold text-foreground">{displayPrice}/mes</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{plan.description}</p>
                </div>

                <ul className="space-y-2 mb-5">
                  {plan.features.slice(0, 5).map((f: string) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <CheckCircle className="w-3.5 h-3.5 text-green-500 flex-shrink-0 mt-0.5" />{f}
                    </li>
                  ))}
                </ul>

                <div className="space-y-2 py-4 border-t border-border">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="text-foreground">{displayPrice}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">IGV (18%)</span>
                    <span className="text-foreground">
                      {currency === 'PEN' ? `${currencySymbol} ${(plan.price * 0.18).toFixed(2)}` : `USD ${((plan.price / exchangeRate) * 0.18).toFixed(2)}`}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between py-3 border-t border-border mb-5">
                  <span className="font-bold text-foreground">Total</span>
                  <span className="font-bold text-xl text-foreground">
                    {currency === 'PEN' ? `${currencySymbol} ${(plan.price * 1.18).toFixed(2)}` : `USD ${((plan.price / exchangeRate) * 1.18).toFixed(2)}`}
                  </span>
                </div>

                <button
                  onClick={handlePay}
                  disabled={loading || !hasConfiguredGateway}
                  className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3.5 rounded-xl transition-all hover:shadow-lg hover:shadow-primary/25 flex items-center justify-center gap-2 disabled:opacity-60 text-sm"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      {hasConfiguredGateway ? `Pagar ${displayPrice}` : 'Pasarela no configurada'}
                    </>
                  )}
                </button>

                {!hasConfiguredGateway && (
                  <p className="text-xs text-center text-muted-foreground mt-2">
                    El administrador debe configurar las credenciales de pago.{' '}
                    <Link to="/contacto" className="text-primary hover:underline">Contactar</Link>
                  </p>
                )}

                <div className="flex items-center justify-center gap-2 mt-4 text-xs text-muted-foreground">
                  <Lock className="w-3.5 h-3.5" />
                  Pago 100% seguro · SSL 256-bit
                </div>

                <div className="mt-4 p-3 bg-muted/50 rounded-xl">
                  <div className="flex items-start gap-2">
                    <Smartphone className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-muted-foreground">
                      Al suscribirte aceptas los <span className="text-primary">Términos de Servicio</span>. Puedes cancelar en cualquier momento desde tu panel.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
