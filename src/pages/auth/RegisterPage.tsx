import { useState, useEffect } from 'react';
import { Link, useNavigate, Navigate, useSearchParams } from '@/lib/router';import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import { useConfig, formatPrice } from '@/store/configStore';
import { toast } from 'sonner';
import { Eye, EyeOff, CircleCheck as CheckCircle, Boxes, ArrowRight, ArrowLeft, User, Mail, Lock, Loader as Loader2, CircleAlert as AlertCircle, Camera, CreditCard } from 'lucide-react';
import { cn } from '@/lib/utils';

const step1Schema = z.object({
  full_name: z.string().min(3, 'Mínimo 3 caracteres'),
  email: z.string().email('Correo inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
  confirm_password: z.string(),
  referral_code: z.string().optional(),
}).refine(d => d.password === d.confirm_password, { message: 'Las contraseñas no coinciden', path: ['confirm_password'] });

type Step1Data = z.infer<typeof step1Schema>;

export default function RegisterPage() {
  const { user } = useAuthStore();
  const { plans, currency, currencySymbol, exchangeRate } = useConfig();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [validating, setValidating] = useState(false);
  const [formData, setFormData] = useState<Step1Data | null>(null);
  const [dupError, setDupError] = useState<{ email?: string }>({});
  const [selectedPlanSlug, setSelectedPlanSlug] = useState<string>('');
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [avatarPreview, setAvatarPreview] = useState<string>('');

  const sortedPlans = [...plans].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

  // Pre-select plan from query param
  useEffect(() => {
    const planId = searchParams.get('plan') || '';
    if (planId) setSelectedPlanSlug(planId);
  }, [searchParams]);

  if (user) return <Navigate to="/dashboard" />;

  const { register, handleSubmit, formState: { errors }, watch } = useForm<Step1Data>({
    resolver: zodResolver(step1Schema),
    defaultValues: { referral_code: searchParams.get('ref') || '' },
  });

  const emailVal = watch('email');

  useEffect(() => {
    if (!emailVal || !emailVal.includes('@')) { setDupError(p => ({ ...p, email: undefined })); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc('check_user_exists', { p_username: '', p_email: emailVal });
      if (data?.email_exists) setDupError(p => ({ ...p, email: 'Este correo ya está registrado' }));
      else setDupError(p => ({ ...p, email: undefined }));
    }, 500);
    return () => clearTimeout(t);
  }, [emailVal]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('La imagen no debe superar 2MB'); return; }
    setAvatarPreview(URL.createObjectURL(file));
    // Will upload after user is created
  };

  const handleStep1 = async (data: Step1Data) => {
    setValidating(true);
    const { data: check } = await supabase.rpc('check_user_exists', { p_username: '', p_email: data.email });
    if (check?.email_exists) {
      setDupError({ email: 'Este correo ya está registrado' });
      setValidating(false);
      toast.error('El correo ya está registrado');
      return;
    }
    setValidating(false);
    setFormData(data);
    setStep(2);
  };

  const handleFinalSubmit = async () => {
    if (!formData) return;
    if (!selectedPlanSlug) {
      toast.error('Debes seleccionar un plan');
      setStep(2);
      return;
    }
    setLoading(true);

    const username = formData.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '');
    const selectedPlan = sortedPlans.find(p => p.slug === selectedPlanSlug);
    const isFree = selectedPlan?.is_free || selectedPlan?.price === 0;

    const { error } = await supabase.auth.signUp({
      email: formData.email,
      password: formData.password,
      options: {
        data: {
          full_name: formData.full_name,
          username: username,
          plan: selectedPlanSlug,
          referral_code: formData.referral_code || searchParams.get('ref') || '',
          avatar_url: avatarPreview || '',
        },
      },
    });

    if (error) {
      const msg = error.message === 'User already registered'
        ? 'Este correo ya está registrado. Intenta iniciar sesión.'
        : error.message === 'Password should be at least 6 characters.'
        ? 'La contraseña debe tener al menos 6 caracteres.'
        : error.message.includes('already registered')
        ? 'Este correo ya está registrado. Intenta iniciar sesión.'
        : error.message;
      toast.error(msg);
      setLoading(false);
      return;
    }

    // Try to sign in immediately (email confirmation is off)
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: formData.email,
      password: formData.password,
    });

    if (signInError) {
      toast.success('¡Cuenta creada! Inicia sesión para continuar.');
      navigate('/login');
      setLoading(false);
      return;
    }

    // Upload avatar if provided
    if (avatarPreview && !avatarUrl) {
      try {
        const { data: { user: authUser } } = await supabase.auth.getUser();
        if (authUser) {
          const file = await fetch(avatarPreview).then(r => r.blob());
          const ext = file.type.split('/')[1] || 'png';
          const path = `${authUser.id}/avatar.${ext}`;
          await supabase.storage.from('avatars').upload(path, file, { upsert: true });
          const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path);
          await supabase.from('profiles').update({ avatar_url: publicUrl }).eq('id', authUser.id);
          setAvatarUrl(publicUrl);
        }
      } catch { /* avatar upload is best-effort */ }
    }

    // If it's a paid plan, redirect to payment page
    if (!isFree) {
      toast.success('¡Cuenta creada! Redirigiendo al pago...');
      navigate(`/pago?plan=${selectedPlanSlug}`);
    } else {
      toast.success('¡Cuenta creada! Redirigiendo a tu panel...');
      navigate('/dashboard');
    }
    setLoading(false);
  };

  const steps = [
    { n: 1, label: 'Datos' },
    { n: 2, label: 'Plan' },
    { n: 3, label: 'Confirmación' },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col overflow-x-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
            <Boxes className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-xl text-foreground">MLM 360</span>
        </Link>
        <div />
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 overflow-x-hidden">
        <div className="w-full max-w-xl">
          {/* Step indicator */}
          <div className="flex items-center justify-center mb-10">
            {steps.map((s, i) => (
              <div key={s.n} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div className={cn(
                    'w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all',
                    step > s.n ? 'bg-green-500 text-white' :
                    step === s.n ? 'bg-primary text-white' :
                    'bg-muted text-muted-foreground'
                  )}>
                    {step > s.n ? <CheckCircle className="w-5 h-5" /> : s.n}
                  </div>
                  <span className={cn('text-xs mt-1.5', step === s.n ? 'text-foreground font-medium' : 'text-muted-foreground')}>{s.label}</span>
                </div>
                {i < steps.length - 1 && (
                  <div className={cn('w-16 sm:w-24 h-0.5 mx-2 sm:mx-4 mb-5 transition-colors', step > s.n ? 'bg-green-500' : 'bg-border')} />
                )}
              </div>
            ))}
          </div>

          {/* Step 1: User data + avatar */}
          {step === 1 && (
            <form onSubmit={handleSubmit(handleStep1)} className="bg-card border border-border rounded-2xl p-5 sm:p-8">
              <h2 className="text-2xl font-bold text-foreground mb-1">Crea tu cuenta</h2>
              <p className="text-muted-foreground mb-6">Solo necesitas tu nombre y correo. Así de simple.</p>

              {/* Avatar upload */}
              <div className="flex flex-col items-center mb-6">
                <div className="relative">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="avatar" className="w-20 h-20 rounded-full object-cover border-2 border-border" />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-muted border-2 border-border flex items-center justify-center">
                      <User className="w-8 h-8 text-muted-foreground" />
                    </div>
                  )}
                  <label className="absolute bottom-0 right-0 w-7 h-7 bg-primary text-white rounded-full flex items-center justify-center cursor-pointer hover:bg-primary/90 transition-colors shadow-md">
                    <Camera className="w-3.5 h-3.5" />
                    <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                  </label>
                </div>
                <p className="text-xs text-muted-foreground mt-2">Foto de perfil (opcional)</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Nombre completo *</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input {...register('full_name')} placeholder="Juan Pérez"
                      className={cn('w-full pl-10 pr-3 py-3 bg-muted border rounded-xl text-foreground text-sm outline-none transition-colors placeholder:text-muted-foreground',
                        errors.full_name ? 'border-destructive' : 'border-border focus:border-primary')} />
                  </div>
                  {errors.full_name && <p className="text-destructive text-xs mt-1">{errors.full_name.message}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Correo electrónico *</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input {...register('email')} type="email" placeholder="juan@ejemplo.com"
                      className={cn('w-full pl-10 pr-3 py-3 bg-muted border rounded-xl text-foreground text-sm outline-none transition-colors placeholder:text-muted-foreground',
                        errors.email || dupError.email ? 'border-destructive' : 'border-border focus:border-primary')} />
                  </div>
                  {errors.email && <p className="text-destructive text-xs mt-1">{errors.email.message}</p>}
                  {dupError.email && <p className="text-destructive text-xs mt-1 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {dupError.email}</p>}
                  <p className="text-xs text-muted-foreground mt-1">Tu usuario se generará automáticamente desde tu correo.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Contraseña *</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input {...register('password')} type={showPassword ? 'text' : 'password'} placeholder="Mínimo 8 caracteres"
                        className={cn('w-full pl-10 pr-10 py-3 bg-muted border rounded-xl text-foreground text-sm outline-none transition-colors placeholder:text-muted-foreground',
                          errors.password ? 'border-destructive' : 'border-border focus:border-primary')} />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {errors.password && <p className="text-destructive text-xs mt-1">{errors.password.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Confirmar contraseña *</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input {...register('confirm_password')} type={showPassword ? 'text' : 'password'} placeholder="Repite tu contraseña"
                        className={cn('w-full pl-10 pr-3 py-3 bg-muted border rounded-xl text-foreground text-sm outline-none transition-colors placeholder:text-muted-foreground',
                          errors.confirm_password ? 'border-destructive' : 'border-border focus:border-primary')} />
                    </div>
                    {errors.confirm_password && <p className="text-destructive text-xs mt-1">{errors.confirm_password.message}</p>}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Código de referido (opcional)</label>
                  <input {...register('referral_code')} placeholder="Ej: GUST001"
                    className="w-full px-3 py-3 bg-muted border border-border focus:border-primary rounded-xl text-foreground text-sm outline-none transition-colors placeholder:text-muted-foreground" />
                  {searchParams.get('ref') && (
                    <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" /> Referido por: {searchParams.get('ref')}
                    </p>
                  )}
                </div>
              </div>

              <button type="submit" disabled={validating}
                className="w-full bg-primary hover:bg-primary/90 text-white font-semibold py-3 rounded-xl mt-6 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                {validating ? <><Loader2 className="w-4 h-4 animate-spin" /> Validando...</> : <>Continuar <ArrowRight className="w-4 h-4" /></>}
              </button>
            </form>
          )}

          {/* Step 2: Plan selection */}
          {step === 2 && formData && (
            <div className="bg-card border border-border rounded-2xl p-5 sm:p-8">
              <h2 className="text-2xl font-bold text-foreground mb-1">Elige tu plan</h2>
              <p className="text-muted-foreground mb-6">Selecciona el plan que mejor se adapte a tus metas. Es obligatorio.</p>

              <div className="grid grid-cols-1 gap-3 mb-6 max-h-[400px] overflow-y-auto pr-2">
                {sortedPlans.map(plan => {
                  const isFree = plan.is_free || plan.price === 0;
                  return (
                    <button key={plan.id} onClick={() => setSelectedPlanSlug(plan.slug)}
                      className={cn('w-full text-left p-4 rounded-xl border-2 transition-all',
                        selectedPlanSlug === plan.slug ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground')}>
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-lg font-bold text-foreground">{plan.name}</span>
                            {plan.badge && <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600">{plan.badge}</span>}
                            {isFree && <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-green-500/10 text-green-600">Gratis</span>}
                          </div>
                          <div className="text-sm text-muted-foreground">{plan.description}</div>
                        </div>
                        <div className="text-right ml-3">
                          <div className="text-xl font-bold text-foreground">
                            {isFree ? 'Gratis' : formatPrice(plan.price, currency, currencySymbol, exchangeRate)}
                          </div>
                          {!isFree && <div className="text-xs text-muted-foreground">/mes</div>}
                        </div>
                      </div>
                      {selectedPlanSlug === plan.slug && plan.features?.length > 0 && (
                        <ul className="mt-3 space-y-1">
                          {plan.features.slice(0, 4).map((f: string) => (
                            <li key={f} className="flex items-center gap-1.5 text-xs text-foreground">
                              <CheckCircle className="w-3 h-3 text-green-500 flex-shrink-0" /> {f}
                            </li>
                          ))}
                        </ul>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-3">
                <button onClick={() => setStep(1)} className="flex-1 border border-border hover:bg-muted py-3 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm font-medium text-foreground">
                  <ArrowLeft className="w-4 h-4" /> Atrás
                </button>
                <button onClick={() => selectedPlanSlug ? setStep(3) : toast.error('Selecciona un plan')}
                  className="flex-1 bg-primary hover:bg-primary/90 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2">
                  Continuar <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Confirmation */}
          {step === 3 && formData && (
            <div className="bg-card border border-border rounded-2xl p-5 sm:p-8">
              <div className="text-center mb-8">
                <div className="w-16 h-16 rounded-full bg-green-500/15 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-8 h-8 text-green-500" />
                </div>
                <h2 className="text-2xl font-bold text-foreground mb-1">¡Todo listo!</h2>
                <p className="text-muted-foreground">Revisa tu información antes de crear la cuenta.</p>
              </div>

              <div className="space-y-3 mb-6">
                {[
                  { label: 'Nombre', value: formData.full_name },
                  { label: 'Correo', value: formData.email },
                  { label: 'Usuario', value: formData.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') },
                  { label: 'Plan', value: sortedPlans.find(p => p.slug === selectedPlanSlug)?.name || selectedPlanSlug },
                  ...(formData.referral_code ? [{ label: 'Referido por', value: formData.referral_code }] : []),
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between py-2.5 border-b border-border/50">
                    <span className="text-muted-foreground text-sm">{label}</span>
                    <span className="text-foreground font-medium text-sm">{value}</span>
                  </div>
                ))}
              </div>

              {(() => {
                const plan = sortedPlans.find(p => p.slug === selectedPlanSlug);
                const isFree = plan?.is_free || plan?.price === 0;
                if (!isFree) return (
                  <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 mb-6 flex items-start gap-3">
                    <CreditCard className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      Este plan requiere pago. Serás redirigido a la pasarela de pago después de crear tu cuenta.
                    </p>
                  </div>
                );
                return (
                  <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4 mb-6">
                    <p className="text-xs text-green-700 dark:text-green-300">
                      Plan gratuito. Tu cuenta se activará inmediatamente después del registro.
                    </p>
                  </div>
                );
              })()}

              <div className="bg-muted rounded-xl p-4 mb-6">
                <p className="text-xs text-muted-foreground">
                  Al crear tu cuenta, aceptas los <span className="text-primary">Términos de Servicio</span> y la <span className="text-primary">Política de Privacidad</span> de MLM 360.
                </p>
              </div>

              <div className="flex gap-3">
                <button onClick={() => setStep(2)} className="flex-1 border border-border hover:bg-muted py-3 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm font-medium text-foreground">
                  <ArrowLeft className="w-4 h-4" /> Atrás
                </button>
                <button onClick={handleFinalSubmit} disabled={loading}
                  className="flex-1 bg-primary hover:bg-primary/90 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                  {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <>Crear cuenta <CheckCircle className="w-4 h-4" /></>}
                </button>
              </div>
            </div>
          )}
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="text-primary font-medium hover:text-primary/80 transition-colors">Inicia sesión</Link>
        </p>
      </div>
    </div>
  );
}
