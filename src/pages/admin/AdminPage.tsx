import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Building2, Shield, Smartphone, Search, Mail, Save, ChevronRight, RefreshCw, MessageCircle, Eye, EyeOff, Lock, CreditCard, Award, Plus, Trash2, CreditCard as Edit2, X, CircleCheck as CheckCircle, DollarSign } from 'lucide-react';
import { useConfig, type Plan, type Rank } from '@/store/configStore';

const modules = [
  { id: 'empresa', icon: Building2, label: 'Empresa', desc: 'Datos de la empresa y branding' },
  { id: 'planes', icon: CreditCard, label: 'Planes', desc: 'Gestionar planes de suscripción' },
  { id: 'rangos', icon: Award, label: 'Rangos', desc: 'Gestionar rangos MLM' },
  { id: 'permisos', icon: Shield, label: 'Permisos', desc: 'Control granular de permisos por rol' },
  { id: 'pwa', icon: Smartphone, label: 'PWA', desc: 'Configuración de la app móvil' },
  { id: 'seo', icon: Search, label: 'SEO', desc: 'Metadatos, Open Graph y SEO técnico' },
  { id: 'correos', icon: Mail, label: 'Correos', desc: 'Plantillas y configuración SMTP' },
  { id: 'auth', icon: Lock, label: 'Auth Social', desc: 'Google OAuth y login social' },
  { id: 'whatsapp', icon: MessageCircle, label: 'WhatsApp', desc: 'Configuración del botón de WhatsApp' },
  { id: 'finanzas', icon: DollarSign, label: 'Finanzas', desc: 'Pasarelas de pago y credenciales' },
];

const permissionRoles = ['super_admin', 'admin', 'inspector', 'user', 'support'];
const roleLabels: Record<string, string> = {
  super_admin: 'Super Admin', admin: 'Administrador', inspector: 'Inspector',
  user: 'Usuario', support: 'Soporte',
};
const permissionList = [
  { key: 'view_dashboard', label: 'Ver dashboard' },
  { key: 'view_users', label: 'Ver usuarios' },
  { key: 'create_users', label: 'Crear usuarios' },
  { key: 'edit_users', label: 'Editar usuarios' },
  { key: 'delete_users', label: 'Eliminar usuarios' },
  { key: 'view_commissions', label: 'Ver comisiones' },
  { key: 'approve_commissions', label: 'Aprobar comisiones' },
  { key: 'view_network', label: 'Ver árbol genealógico' },
  { key: 'export_data', label: 'Exportar datos' },
  { key: 'configure_system', label: 'Configurar sistema' },
  { key: 'view_reports', label: 'Ver reportes' },
  { key: 'create_reports', label: 'Crear reportes' },
  { key: 'manage_roles', label: 'Gestionar roles' },
  { key: 'api_access', label: 'Acceso a API' },
];

const defaultPermissions: Record<string, Record<string, boolean>> = {
  super_admin: Object.fromEntries(permissionList.map(p => [p.key, true])),
  admin: Object.fromEntries(permissionList.map(p => [p.key, !['delete_users', 'manage_roles', 'api_access'].includes(p.key)])),
  inspector: Object.fromEntries(permissionList.map(p => [p.key, ['view_dashboard', 'view_users', 'view_commissions', 'view_network', 'view_reports'].includes(p.key)])),
  user: Object.fromEntries(permissionList.map(p => [p.key, ['view_dashboard', 'view_commissions', 'view_network', 'view_reports'].includes(p.key)])),
  support: Object.fromEntries(permissionList.map(p => [p.key, ['view_dashboard', 'view_users', 'create_users', 'view_commissions', 'view_reports', 'create_reports'].includes(p.key)])),
};

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!checked)}
      className={cn('w-11 h-6 rounded-full relative transition-colors duration-200', checked ? 'bg-primary' : 'bg-muted-foreground/30')}>
      <div className={cn('w-4 h-4 bg-white rounded-full absolute top-1 transition-transform duration-200', checked ? 'translate-x-6' : 'translate-x-1')} />
    </button>
  );
}

export default function AdminPage() {
  const { user } = useAuthStore();
  const [activeModule, setActiveModule] = useState('empresa');
  const [permissions, setPermissions] = useState(defaultPermissions);
  const [savingPerms, setSavingPerms] = useState(false);
  const [config, setConfig] = useState<Record<string, string>>({});
  const [, setLoadingConfig] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  const isAdmin = user?.role === 'super_admin' || user?.role === 'admin';

  useEffect(() => {
    supabase.from('system_config').select('*').then(({ data }) => {
      if (data) {
        const map: Record<string, string> = {};
        data.forEach((row: any) => { map[row.key] = row.value; });
        setConfig(map);
      }
      setLoadingConfig(false);
    });
  }, []);

  const togglePermission = (role: string, perm: string) => {
    setPermissions(prev => ({ ...prev, [role]: { ...prev[role], [perm]: !prev[role][perm] } }));
  };

  const savePermissions = async () => {
    setSavingPerms(true);
    await supabase.from('system_config').upsert({
      key: 'role_permissions',
      value: JSON.stringify(permissions),
      category: 'permissions',
      updated_at: new Date().toISOString(),
    }, { onConflict: 'key' });
    toast.success('Permisos guardados correctamente');
    setSavingPerms(false);
  };

  const saveConfigKeys = async (keys: string[], category: string = 'general') => {
    setSavingConfig(true);
    for (const key of keys) {
      await supabase.from('system_config').upsert({
        key, value: config[key] ?? '', category, updated_at: new Date().toISOString(),
      }, { onConflict: 'key' });
    }
    toast.success('Configuración guardada');
    setSavingConfig(false);
  };

  const c = (key: string) => config[key] ?? '';
  const setC = (key: string, val: string) => setConfig(prev => ({ ...prev, [key]: val }));

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center h-64 text-center">
        <div>
          <Lock className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">No tienes permisos para acceder a esta sección.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Panel de Administración</h1>
        <p className="text-muted-foreground text-sm mt-1">Configura todos los aspectos del sistema MLM 360.</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Module list */}
        <div className="lg:w-56 flex-shrink-0">
          <div className="bg-card border border-border rounded-xl overflow-hidden flex lg:flex-col flex-row overflow-x-auto">
            {modules.map(mod => (
              <button key={mod.id} onClick={() => setActiveModule(mod.id)}
                className={cn(
                  'w-full flex items-center gap-3 px-4 py-3.5 text-left border-b border-border/50 last:border-0 transition-colors flex-shrink-0 lg:flex-shrink',
                  activeModule === mod.id ? 'bg-primary/10 text-primary' : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                )}>
                <mod.icon className="w-4 h-4 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium whitespace-nowrap">{mod.label}</div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 flex-shrink-0 hidden lg:block" />
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Empresa */}
          {activeModule === 'empresa' && (
            <div className="bg-card border border-border rounded-xl p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-foreground mb-5">Información de la Empresa</h2>
              <div className="space-y-4 max-w-lg">
                {[
                  { k: 'company_name', label: 'Nombre de la empresa', placeholder: 'MLM 360' },
                  { k: 'company_email', label: 'Correo corporativo', placeholder: 'contacto@mlm360.pe' },
                  { k: 'company_phone', label: 'Teléfono', placeholder: '+51 1 234 5678' },
                  { k: 'company_address', label: 'Dirección', placeholder: 'Av. Javier Prado, Lima' },
                  { k: 'company_ruc', label: 'RUC', placeholder: '20123456789' },
                ].map(f => (
                  <div key={f.k}>
                    <label className="block text-sm font-medium text-foreground mb-1.5">{f.label}</label>
                    <input value={c(f.k)} onChange={e => setC(f.k, e.target.value)} placeholder={f.placeholder}
                      className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-foreground text-sm outline-none focus:border-primary transition-colors" />
                  </div>
                ))}
                <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div>
                    <div className="text-sm font-medium text-foreground">Modo mantenimiento</div>
                    <div className="text-xs text-muted-foreground">Bloquea el acceso al sistema</div>
                  </div>
                  <ToggleSwitch checked={c('maintenance_mode') === 'true'} onChange={v => setC('maintenance_mode', String(v))} />
                </div>
                <button onClick={() => saveConfigKeys(['company_name', 'company_email', 'company_phone', 'company_address', 'company_ruc', 'maintenance_mode'])}
                  disabled={savingConfig}
                  className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg hover:bg-primary/90 text-sm font-medium transition-colors disabled:opacity-50">
                  {savingConfig ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar cambios
                </button>
              </div>
            </div>
          )}

          {/* Permisos */}
          {activeModule === 'permisos' && (
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-4 sm:px-5 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Matriz de Permisos</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">Controla qué puede hacer cada rol en el sistema.</p>
                </div>
                <button onClick={savePermissions} disabled={savingPerms}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 text-sm font-medium transition-colors disabled:opacity-50 flex-shrink-0">
                  {savingPerms ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="text-left px-4 sm:px-5 py-3 text-xs font-semibold text-muted-foreground">Permiso</th>
                      {permissionRoles.map(r => (
                        <th key={r} className="text-center px-2 sm:px-3 py-3 text-xs font-semibold text-muted-foreground whitespace-nowrap">{roleLabels[r]}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {permissionList.map(perm => (
                      <tr key={perm.key} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                        <td className="px-4 sm:px-5 py-3 text-sm text-foreground">{perm.label}</td>
                        {permissionRoles.map(role => (
                          <td key={role} className="px-2 sm:px-3 py-3 text-center">
                            <button onClick={() => togglePermission(role, perm.key)}
                              className={cn(
                                'w-5 h-5 rounded border-2 flex items-center justify-center mx-auto transition-colors',
                                permissions[role]?.[perm.key] ? 'bg-primary border-primary text-white' : 'border-border hover:border-muted-foreground'
                              )}>
                              {permissions[role]?.[perm.key] && <span className="text-xs">✓</span>}
                            </button>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Auth Social */}
          {activeModule === 'auth' && (
            <div className="bg-card border border-border rounded-xl p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-foreground flex items-center gap-2"><Lock className="w-4 h-4 text-primary" /> Google OAuth</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Configura el login con Google. Los usuarios podrán iniciar sesión con su cuenta de Google.</p>
              </div>
              <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                <div>
                  <div className="text-sm font-medium text-foreground">Habilitar login con Google</div>
                  <div className="text-xs text-muted-foreground">Permite a los usuarios registrarse e iniciar sesión con Google</div>
                </div>
                <ToggleSwitch checked={c('google_oauth_enabled') === 'true'} onChange={v => setC('google_oauth_enabled', String(v))} />
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">Google Client ID</label>
                  <div className="relative">
                    <input type={showSecrets['google_client_id'] ? 'text' : 'password'} value={c('google_client_id')}
                      onChange={e => setC('google_client_id', e.target.value)} placeholder="xxxxxxxxxx.apps.googleusercontent.com"
                      className="w-full px-3 py-2.5 pr-10 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary transition-colors font-mono" />
                    <button type="button" onClick={() => setShowSecrets(p => ({ ...p, google_client_id: !p.google_client_id }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showSecrets['google_client_id'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">Google Client Secret</label>
                  <div className="relative">
                    <input type={showSecrets['google_client_secret'] ? 'text' : 'password'} value={c('google_client_secret')}
                      onChange={e => setC('google_client_secret', e.target.value)} placeholder="GOCSPX-xxxxxxxxxxxxx"
                      className="w-full px-3 py-2.5 pr-10 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary transition-colors font-mono" />
                    <button type="button" onClick={() => setShowSecrets(p => ({ ...p, google_client_secret: !p.google_client_secret }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showSecrets['google_client_secret'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-xs text-blue-700 dark:text-blue-300">
                <p className="font-medium mb-1">Instrucciones:</p>
                <ol className="list-decimal list-inside space-y-0.5">
                  <li>Ve a Google Cloud Console → APIs & Services → Credentials</li>
                  <li>Crea un OAuth 2.0 Client ID</li>
                  <li>Copia el Client ID y Client Secret aquí</li>
                  <li>Configura la URL de redirección: <code className="bg-blue-500/10 px-1 rounded">https://tu-dominio.supabase.co/auth/v1/callback</code></li>
                </ol>
              </div>
              <button onClick={() => saveConfigKeys(['google_oauth_enabled', 'google_client_id', 'google_client_secret'], 'auth')}
                disabled={savingConfig}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg hover:bg-primary/90 text-sm font-medium transition-colors disabled:opacity-50">
                {savingConfig ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar configuración
              </button>
            </div>
          )}

          {/* WhatsApp */}
          {activeModule === 'whatsapp' && (
            <div className="bg-card border border-border rounded-xl p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-foreground flex items-center gap-2"><MessageCircle className="w-4 h-4 text-green-500" /> Configuración de WhatsApp</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Configura el botón flotante de WhatsApp que aparece en el sitio.</p>
              </div>
              <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                <div>
                  <div className="text-sm font-medium text-foreground">Botón de WhatsApp visible</div>
                  <div className="text-xs text-muted-foreground">Muestra u oculta el botón flotante en el sitio público</div>
                </div>
                <ToggleSwitch checked={c('whatsapp_enabled') === 'true'} onChange={v => setC('whatsapp_enabled', String(v))} />
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">Número de WhatsApp</label>
                  <input value={c('whatsapp_number')} onChange={e => setC('whatsapp_number', e.target.value)}
                    placeholder="51987654321"
                    className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary transition-colors font-mono" />
                  <p className="text-xs text-muted-foreground mt-1">Incluye el código de país sin "+". Ej: 51 para Perú, 34 para España.</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">Mensaje predeterminado</label>
                  <textarea value={c('whatsapp_message')} onChange={e => setC('whatsapp_message', e.target.value)}
                    placeholder="Hola, me gustaría más información sobre MLM 360" rows={3}
                    className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary transition-colors resize-none" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">Posición del botón</label>
                  <select value={c('whatsapp_position')} onChange={e => setC('whatsapp_position', e.target.value)}
                    className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary">
                    <option value="bottom-right">Abajo a la derecha</option>
                    <option value="bottom-left">Abajo a la izquierda</option>
                  </select>
                </div>
              </div>
              <button onClick={() => saveConfigKeys(['whatsapp_enabled', 'whatsapp_number', 'whatsapp_message', 'whatsapp_position'], 'whatsapp')}
                disabled={savingConfig}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg hover:bg-primary/90 text-sm font-medium transition-colors disabled:opacity-50">
                {savingConfig ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar configuración
              </button>
            </div>
          )}

          {/* PWA */}
          {activeModule === 'pwa' && (
            <div className="bg-card border border-border rounded-xl p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-foreground mb-5">Configuración PWA</h2>
              <div className="space-y-4 max-w-lg">
                {[
                  { k: 'pwa_name', label: 'Nombre de la app', placeholder: 'MLM 360' },
                  { k: 'pwa_short_name', label: 'Nombre corto', placeholder: 'MLM360' },
                  { k: 'pwa_description', label: 'Descripción', placeholder: 'Sistema MLM empresarial premium' },
                ].map(f => (
                  <div key={f.k}>
                    <label className="block text-sm font-medium text-foreground mb-1.5">{f.label}</label>
                    <input value={c(f.k)} onChange={e => setC(f.k, e.target.value)} placeholder={f.placeholder}
                      className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-foreground text-sm outline-none focus:border-primary transition-colors" />
                  </div>
                ))}
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Color del tema</label>
                  <input type="color" value={c('pwa_theme_color') || '#1d4ed8'} onChange={e => setC('pwa_theme_color', e.target.value)}
                    className="w-full h-10 px-2 py-1 bg-muted border border-border rounded-lg text-foreground text-sm outline-none focus:border-primary" />
                </div>
                <button onClick={() => saveConfigKeys(['pwa_name', 'pwa_short_name', 'pwa_description', 'pwa_theme_color'], 'pwa')}
                  disabled={savingConfig}
                  className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg hover:bg-primary/90 text-sm font-medium transition-colors disabled:opacity-50">
                  {savingConfig ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar cambios
                </button>
              </div>
            </div>
          )}

          {/* SEO */}
          {activeModule === 'seo' && (
            <div className="bg-card border border-border rounded-xl p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-foreground mb-5">Configuración SEO</h2>
              <div className="space-y-4 max-w-lg">
                {[
                  { k: 'seo_title', label: 'Título de la página', placeholder: 'MLM 360 - Sistema Empresarial Premium' },
                  { k: 'seo_keywords', label: 'Palabras clave', placeholder: 'mlm peru, red de mercadeo, afiliados' },
                  { k: 'seo_og_image', label: 'Imagen Open Graph', placeholder: 'https://mlm360.pe/og-image.jpg' },
                  { k: 'seo_ga_id', label: 'Google Analytics ID', placeholder: 'G-XXXXXXXXXX' },
                ].map(f => (
                  <div key={f.k}>
                    <label className="block text-sm font-medium text-foreground mb-1.5">{f.label}</label>
                    <input value={c(f.k)} onChange={e => setC(f.k, e.target.value)} placeholder={f.placeholder}
                      className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-foreground text-sm outline-none focus:border-primary transition-colors" />
                  </div>
                ))}
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Descripción meta</label>
                  <textarea value={c('seo_description')} onChange={e => setC('seo_description', e.target.value)} rows={3}
                    placeholder="El sistema MLM empresarial más completo del Perú"
                    className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-foreground text-sm outline-none focus:border-primary transition-colors resize-none" />
                </div>
                <button onClick={() => saveConfigKeys(['seo_title', 'seo_description', 'seo_keywords', 'seo_og_image', 'seo_ga_id'], 'seo')}
                  disabled={savingConfig}
                  className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg hover:bg-primary/90 text-sm font-medium transition-colors disabled:opacity-50">
                  {savingConfig ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar cambios
                </button>
              </div>
            </div>
          )}

          {/* Correos */}
          {activeModule === 'correos' && (
            <div className="bg-card border border-border rounded-xl p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-foreground mb-5">Configuración de Correos</h2>
              <div className="space-y-4 max-w-lg">
                {[
                  { k: 'smtp_host', label: 'Servidor SMTP', placeholder: 'smtp.gmail.com' },
                  { k: 'smtp_port', label: 'Puerto', placeholder: '587' },
                  { k: 'smtp_user', label: 'Correo de envío', placeholder: 'no-reply@mlm360.pe' },
                  { k: 'smtp_name', label: 'Nombre del remitente', placeholder: 'MLM 360' },
                ].map(f => (
                  <div key={f.k}>
                    <label className="block text-sm font-medium text-foreground mb-1.5">{f.label}</label>
                    <input value={c(f.k)} onChange={e => setC(f.k, e.target.value)} placeholder={f.placeholder}
                      className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-foreground text-sm outline-none focus:border-primary transition-colors" />
                  </div>
                ))}
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Contraseña SMTP</label>
                  <div className="relative">
                    <input type={showSecrets['smtp_pass'] ? 'text' : 'password'} value={c('smtp_pass')}
                      onChange={e => setC('smtp_pass', e.target.value)} placeholder="••••••••"
                      className="w-full px-3 py-2.5 pr-10 bg-muted border border-border rounded-lg text-foreground text-sm outline-none focus:border-primary transition-colors" />
                    <button type="button" onClick={() => setShowSecrets(p => ({ ...p, smtp_pass: !p.smtp_pass }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showSecrets['smtp_pass'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button onClick={() => saveConfigKeys(['smtp_host', 'smtp_port', 'smtp_user', 'smtp_name', 'smtp_pass'], 'email')}
                  disabled={savingConfig}
                  className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg hover:bg-primary/90 text-sm font-medium transition-colors disabled:opacity-50">
                  {savingConfig ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar configuración
                </button>
              </div>
            </div>
          )}

          {/* ── PLANES ── */}
          {activeModule === 'planes' && <PlansManager />}

          {/* ── RANGOS ── */}
          {activeModule === 'rangos' && <RanksManager />}

          {/* ── FINANZAS ── */}
          {activeModule === 'finanzas' && <GatewaysManager />}
        </div>
      </div>
    </div>
  );
}

// ── Plans Manager ──
function PlansManager() {
  const { refresh } = useConfig();
  const [editing, setEditing] = useState<Plan | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [allPlans, setAllPlans] = useState<Plan[]>([]);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const fetchAll = async () => {
    const { data } = await supabase.from('plans').select('*').order('sort_order');
    if (data) setAllPlans(data.map((p: any) => ({ ...p, features: Array.isArray(p.features) ? p.features : JSON.parse(p.features || '[]') })));
  };

  useEffect(() => { fetchAll(); }, []);

  const handleSave = async (plan: Partial<Plan>) => {
    setSaving(true);
    const { id, created_at, updated_at, ...fields } = plan as any;
    const payload = { ...fields, features: JSON.stringify(fields.features || []), updated_at: new Date().toISOString() };
    if (id) {
      await supabase.from('plans').update(payload).eq('id', id);
    } else {
      await supabase.from('plans').insert(payload);
    }
    setSaving(false);
    setShowForm(false);
    setEditing(null);
    fetchAll();
    refresh();
    toast.success(id ? 'Plan actualizado' : 'Plan creado');
  };

  const handleDelete = async (id: string) => {
    await supabase.from('plans').delete().eq('id', id);
    setDeleteId(null);
    fetchAll();
    refresh();
    toast.success('Plan eliminado');
  };

  const togglePopular = async (plan: Plan) => {
    await supabase.from('plans').update({ is_popular: !plan.is_popular, updated_at: new Date().toISOString() }).eq('id', plan.id);
    fetchAll();
    refresh();
  };

  const toggleActive = async (plan: Plan) => {
    await supabase.from('plans').update({ is_active: !plan.is_active, updated_at: new Date().toISOString() }).eq('id', plan.id);
    fetchAll();
    refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Gestión de Planes</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Crea, edita y gestiona los planes de suscripción.</p>
        </div>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
          <Plus className="w-4 h-4" /> Nuevo plan
        </button>
      </div>

      {showForm ? (
        <PlanForm plan={editing} onSave={handleSave} onCancel={() => { setShowForm(false); setEditing(null); }} saving={saving} />
      ) : (
        <div className="space-y-3">
          {allPlans.map(plan => (
            <div key={plan.id} className="bg-card border border-border rounded-xl p-4 flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-bold text-foreground">{plan.name}</span>
                  {plan.badge && <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">{plan.badge}</span>}
                  {plan.is_popular && <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 font-medium">Popular</span>}
                  {!plan.is_active && <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/10 text-red-500 font-medium">Inactivo</span>}
                </div>
                <div className="text-xs text-muted-foreground">{plan.description}</div>
                <div className="text-sm font-bold text-foreground mt-1">S/ {plan.price}{plan.trial_days > 0 && <span className="text-xs text-green-600 ml-2">{plan.trial_days} días gratis</span>}</div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button onClick={() => togglePopular(plan)} className={cn('p-2 rounded-lg transition-colors', plan.is_popular ? 'text-amber-500 hover:bg-amber-500/10' : 'text-muted-foreground hover:bg-muted')} title="Marcar como popular">
                  <Award className="w-4 h-4" />
                </button>
                <button onClick={() => toggleActive(plan)} className={cn('p-2 rounded-lg transition-colors', plan.is_active ? 'text-green-500 hover:bg-green-500/10' : 'text-red-500 hover:bg-red-500/10')} title="Activar/desactivar">
                  {plan.is_active ? <CheckCircle className="w-4 h-4" /> : <X className="w-4 h-4" />}
                </button>
                <button onClick={() => { setEditing(plan); setShowForm(true); }} className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-blue-500 transition-colors" title="Editar">
                  <Edit2 className="w-4 h-4" />
                </button>
                <button onClick={() => setDeleteId(plan.id)} className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-red-500 transition-colors" title="Eliminar">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {allPlans.length === 0 && <div className="text-center py-12 text-muted-foreground text-sm">No hay planes. Crea el primero.</div>}
        </div>
      )}

      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm shadow-2xl p-6">
            <h3 className="text-lg font-bold text-foreground text-center mb-2">Eliminar plan</h3>
            <p className="text-sm text-muted-foreground text-center mb-5">¿Estás seguro? Esta acción no se puede deshacer.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteId(null)} className="flex-1 border border-border rounded-xl py-2.5 text-sm font-medium hover:bg-muted transition-colors">Cancelar</button>
              <button onClick={() => handleDelete(deleteId)} className="flex-1 bg-red-600 text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-red-700 transition-colors">Eliminar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PlanForm({ plan, onSave, onCancel, saving }: { plan: Plan | null; onSave: (p: Partial<Plan>) => void; onCancel: () => void; saving: boolean }) {
  const [form, setForm] = useState({
    name: plan?.name || '',
    slug: plan?.slug || '',
    description: plan?.description || '',
    price: plan?.price || 0,
    badge: plan?.badge || '',
    is_popular: plan?.is_popular || false,
    is_active: plan?.is_active ?? true,
    is_free: plan?.is_free ?? false,
    sort_order: plan?.sort_order || 0,
    trial_days: plan?.trial_days || 0,
    features: (plan?.features || []).join('\n'),
  });

  const handleSave = () => {
    onSave({
      ...(plan?.id ? { id: plan.id } : {}),
      name: form.name,
      slug: form.slug || form.name.toLowerCase().replace(/\s+/g, '-'),
      description: form.description,
      price: Number(form.price),
      badge: form.badge || null,
      is_popular: form.is_popular,
      is_active: form.is_active,
      is_free: form.is_free,
      sort_order: Number(form.sort_order),
      trial_days: Number(form.trial_days),
      features: form.features.split('\n').filter(Boolean),
    });
  };

  return (
    <div className="bg-card border border-border rounded-xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">{plan ? 'Editar plan' : 'Nuevo plan'}</h3>
        <button onClick={onCancel} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted text-muted-foreground"><X className="w-4 h-4" /></button>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Nombre *</label>
          <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Pro"
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary" />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Slug (identificador)</label>
          <input value={form.slug} onChange={e => setForm(p => ({ ...p, slug: e.target.value }))} placeholder="pro"
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary" />
        </div>
      </div>
      <div>
        <label className="block text-xs font-medium text-foreground mb-1.5">Descripción</label>
        <input value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Para profesionales..."
          className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Precio (PEN)</label>
          <input type="number" value={form.price} onChange={e => setForm(p => ({ ...p, price: Number(e.target.value) }))} placeholder="299"
            disabled={form.is_free}
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary disabled:opacity-50" />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Días de prueba</label>
          <input type="number" value={form.trial_days} onChange={e => setForm(p => ({ ...p, trial_days: Number(e.target.value) }))} placeholder="0"
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary" />
        </div>
      </div>
      <div>
        <label className="block text-xs font-medium text-foreground mb-1.5">Insignia (badge)</label>
        <input value={form.badge} onChange={e => setForm(p => ({ ...p, badge: e.target.value }))} placeholder="Más Popular"
          className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary" />
      </div>
      <div>
        <label className="block text-xs font-medium text-foreground mb-1.5">Características (una por línea)</label>
        <textarea value={form.features} onChange={e => setForm(p => ({ ...p, features: e.target.value }))} rows={6} placeholder={"Red ilimitada\nComisiones 8%\nSoporte 24/7"}
          className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary resize-none" />
      </div>
      <div className="flex items-center gap-6 flex-wrap">
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={form.is_free} onChange={e => setForm(p => ({ ...p, is_free: e.target.checked, price: e.target.checked ? 0 : p.price }))} className="w-4 h-4 rounded" />
          Plan gratuito (Free)
        </label>
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={form.is_popular} onChange={e => setForm(p => ({ ...p, is_popular: e.target.checked }))} className="w-4 h-4 rounded" />
          Marcar como más popular
        </label>
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={form.is_active} onChange={e => setForm(p => ({ ...p, is_active: e.target.checked }))} className="w-4 h-4 rounded" />
          Activo
        </label>
      </div>
      <div className="flex gap-3 pt-2">
        <button onClick={onCancel} className="flex-1 border border-border rounded-xl py-2.5 text-sm font-medium hover:bg-muted transition-colors">Cancelar</button>
        <button onClick={handleSave} disabled={saving} className="flex-1 bg-primary text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-primary/90 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
          {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar
        </button>
      </div>
    </div>
  );
}

// ── Ranks Manager ──
function RanksManager() {
  const { refresh } = useConfig();
  const [editing, setEditing] = useState<Rank | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [allRanks, setAllRanks] = useState<Rank[]>([]);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const fetchAll = async () => {
    const { data } = await supabase.from('ranks').select('*').order('sort_order');
    if (data) setAllRanks(data as Rank[]);
  };

  useEffect(() => { fetchAll(); }, []);

  const handleSave = async (rank: Partial<Rank>) => {
    setSaving(true);
    const { id, created_at, updated_at, ...fields } = rank as any;
    const payload = { ...fields, updated_at: new Date().toISOString() };
    if (id) {
      await supabase.from('ranks').update(payload).eq('id', id);
    } else {
      await supabase.from('ranks').insert(payload);
    }
    setSaving(false);
    setShowForm(false);
    setEditing(null);
    fetchAll();
    refresh();
    toast.success(id ? 'Rango actualizado' : 'Rango creado');
  };

  const handleDelete = async (id: string) => {
    await supabase.from('ranks').delete().eq('id', id);
    setDeleteId(null);
    fetchAll();
    refresh();
    toast.success('Rango eliminado');
  };

  const toggleActive = async (rank: Rank) => {
    await supabase.from('ranks').update({ is_active: !rank.is_active, updated_at: new Date().toISOString() }).eq('id', rank.id);
    fetchAll();
    refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Gestión de Rangos</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Crea, edita y gestiona los rangos del sistema MLM.</p>
        </div>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
          <Plus className="w-4 h-4" /> Nuevo rango
        </button>
      </div>

      {showForm ? (
        <RankForm rank={editing} onSave={handleSave} onCancel={() => { setShowForm(false); setEditing(null); }} saving={saving} />
      ) : (
        <div className="space-y-3">
          {allRanks.map(rank => (
            <div key={rank.id} className="bg-card border border-border rounded-xl p-4 flex items-center gap-4">
              <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0', rank.bg_color)}>{rank.icon}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className={cn('text-sm font-bold', rank.color)}>{rank.name}</span>
                  {!rank.is_active && <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/10 text-red-500 font-medium">Inactivo</span>}
                </div>
                <div className="text-xs text-muted-foreground">Bono: S/ {rank.bonus} · {rank.min_affiliates} afiliados · S/ {rank.min_volume} volumen</div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button onClick={() => toggleActive(rank)} className={cn('p-2 rounded-lg transition-colors', rank.is_active ? 'text-green-500 hover:bg-green-500/10' : 'text-red-500 hover:bg-red-500/10')} title="Activar/desactivar">
                  {rank.is_active ? <CheckCircle className="w-4 h-4" /> : <X className="w-4 h-4" />}
                </button>
                <button onClick={() => { setEditing(rank); setShowForm(true); }} className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-blue-500 transition-colors" title="Editar">
                  <Edit2 className="w-4 h-4" />
                </button>
                <button onClick={() => setDeleteId(rank.id)} className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-red-500 transition-colors" title="Eliminar">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {allRanks.length === 0 && <div className="text-center py-12 text-muted-foreground text-sm">No hay rangos. Crea el primero.</div>}
        </div>
      )}

      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm shadow-2xl p-6">
            <h3 className="text-lg font-bold text-foreground text-center mb-2">Eliminar rango</h3>
            <p className="text-sm text-muted-foreground text-center mb-5">¿Estás seguro? Esta acción no se puede deshacer.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteId(null)} className="flex-1 border border-border rounded-xl py-2.5 text-sm font-medium hover:bg-muted transition-colors">Cancelar</button>
              <button onClick={() => handleDelete(deleteId)} className="flex-1 bg-red-600 text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-red-700 transition-colors">Eliminar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RankForm({ rank, onSave, onCancel, saving }: { rank: Rank | null; onSave: (r: Partial<Rank>) => void; onCancel: () => void; saving: boolean }) {
  const [form, setForm] = useState({
    name: rank?.name || '',
    slug: rank?.slug || '',
    description: rank?.description || '',
    icon: rank?.icon || '🏆',
    color: rank?.color || 'text-amber-600',
    bg_color: rank?.bg_color || 'bg-amber-500/10',
    border_color: rank?.border_color || 'border-amber-500/30',
    bonus: rank?.bonus || 0,
    min_affiliates: rank?.min_affiliates || 0,
    min_volume: rank?.min_volume || 0,
    sort_order: rank?.sort_order || 0,
    is_active: rank?.is_active ?? true,
  });

  const handleSave = () => {
    onSave({
      ...(rank?.id ? { id: rank.id } : {}),
      name: form.name,
      slug: form.slug || form.name.toLowerCase().replace(/\s+/g, '-'),
      description: form.description,
      icon: form.icon,
      color: form.color,
      bg_color: form.bg_color,
      border_color: form.border_color,
      bonus: Number(form.bonus),
      min_affiliates: Number(form.min_affiliates),
      min_volume: Number(form.min_volume),
      sort_order: Number(form.sort_order),
      is_active: form.is_active,
    });
  };

  return (
    <div className="bg-card border border-border rounded-xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">{rank ? 'Editar rango' : 'Nuevo rango'}</h3>
        <button onClick={onCancel} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted text-muted-foreground"><X className="w-4 h-4" /></button>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Nombre *</label>
          <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Diamante"
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary" />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Slug</label>
          <input value={form.slug} onChange={e => setForm(p => ({ ...p, slug: e.target.value }))} placeholder="diamond"
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary" />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Icono (emoji)</label>
          <input value={form.icon} onChange={e => setForm(p => ({ ...p, icon: e.target.value }))} placeholder="💎"
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary text-center text-xl" />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Bono (S/)</label>
          <input type="number" value={form.bonus} onChange={e => setForm(p => ({ ...p, bonus: Number(e.target.value) }))} placeholder="5000"
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary" />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Min. afiliados</label>
          <input type="number" value={form.min_affiliates} onChange={e => setForm(p => ({ ...p, min_affiliates: Number(e.target.value) }))} placeholder="150"
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary" />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Min. volumen</label>
          <input type="number" value={form.min_volume} onChange={e => setForm(p => ({ ...p, min_volume: Number(e.target.value) }))} placeholder="500000"
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Color texto</label>
          <input value={form.color} onChange={e => setForm(p => ({ ...p, color: e.target.value }))} placeholder="text-cyan-400"
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary font-mono" />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Color fondo</label>
          <input value={form.bg_color} onChange={e => setForm(p => ({ ...p, bg_color: e.target.value }))} placeholder="bg-cyan-400/10"
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary font-mono" />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Color borde</label>
          <input value={form.border_color} onChange={e => setForm(p => ({ ...p, border_color: e.target.value }))} placeholder="border-cyan-400/30"
            className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary font-mono" />
        </div>
      </div>
      <div>
        <label className="block text-xs font-medium text-foreground mb-1.5">Icono (emoji, nombre Lucide, o URL SVG)</label>
        <input value={form.icon} onChange={e => setForm(p => ({ ...p, icon: e.target.value }))} placeholder="medal, gem, crown, o emoji, o URL"
          className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary" />
        <p className="text-xs text-muted-foreground mt-1">Opciones: medal, gem, crown, disc, star, award - o un emoji - o URL de imagen SVG</p>
      </div>
      <div>
        <label className="block text-xs font-medium text-foreground mb-1.5">Descripción</label>
        <input value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Líderes destacados"
          className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary" />
      </div>
      <div className="flex items-center gap-6">
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={form.is_active} onChange={e => setForm(p => ({ ...p, is_active: e.target.checked }))} className="w-4 h-4 rounded" />
          Activo
        </label>
      </div>
      <div className="flex gap-3 pt-2">
        <button onClick={onCancel} className="flex-1 border border-border rounded-xl py-2.5 text-sm font-medium hover:bg-muted transition-colors">Cancelar</button>
        <button onClick={handleSave} disabled={saving} className="flex-1 bg-primary text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-primary/90 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
          {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar
        </button>
      </div>
    </div>
  );
}

// ── Gateways Manager ──
function GatewaysManager() {
  const [gateways, setGateways] = useState<any[]>([]);
  const [saving, setSaving] = useState<string | null>(null);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [creds, setCreds] = useState<Record<string, Record<string, string>>>({});
  const [commRates, setCommRates] = useState<Record<string, string>>({});
  const [fixerKey, setFixerKey] = useState('');
  const [exchangeRate, setExchangeRate] = useState('3.72');
  const [savingCurrency, setSavingCurrency] = useState(false);
  const [refreshingRate, setRefreshingRate] = useState(false);

  const fetchAll = async () => {
    const { data } = await supabase.from('payment_gateways').select('*').order('created_at');
    if (data) {
      setGateways(data);
      const map: Record<string, Record<string, string>> = {};
      const ratesMap: Record<string, string> = {};
      data.forEach((g: any) => {
        map[g.id] = { ...g.credentials };
        ratesMap[g.id] = String(g.commission_rate ?? 0);
      });
      setCreds(map);
      setCommRates(ratesMap);
    }
  };

  useEffect(() => {
    fetchAll();
    supabase.from('system_config').select('key,value').in('key', ['fixer_api_key','exchange_rate_usd']).then(({ data }) => {
      if (data) {
        data.forEach((r: any) => {
          if (r.key === 'fixer_api_key') setFixerKey(r.value || '');
          if (r.key === 'exchange_rate_usd') setExchangeRate(r.value || '3.72');
        });
      }
    });
  }, []);

  const saveCurrencyConfig = async () => {
    setSavingCurrency(true);
    await supabase.from('system_config').upsert([
      { key: 'fixer_api_key', value: fixerKey, category: 'currency', updated_at: new Date().toISOString() },
      { key: 'exchange_rate_usd', value: exchangeRate, category: 'currency', updated_at: new Date().toISOString() },
    ], { onConflict: 'key' });
    toast.success('Configuración de moneda guardada');
    setSavingCurrency(false);
  };

  const refreshRate = async () => {
    setRefreshingRate(true);
    try {
      const { data } = await supabase.functions.invoke('exchange-rate');
      if (data?.rate) {
        setExchangeRate(String(data.rate));
        toast.success(`Tipo de cambio actualizado: S/ ${data.rate} (${data.source})`);
      } else {
        toast.error('No se pudo obtener el tipo de cambio');
      }
    } catch {
      toast.error('Error al conectar con el servicio de tipo de cambio');
    }
    setRefreshingRate(false);
  };

  const toggleActive = async (gw: any) => {
    await supabase.from('payment_gateways').update({ is_active: !gw.is_active, updated_at: new Date().toISOString() }).eq('id', gw.id);
    fetchAll();
    toast.success(`${gw.name} ${!gw.is_active ? 'activado' : 'desactivado'}`);
  };

  const toggleTestMode = async (gw: any) => {
    await supabase.from('payment_gateways').update({ test_mode: !gw.test_mode, updated_at: new Date().toISOString() }).eq('id', gw.id);
    fetchAll();
    toast.success(`${gw.name}: ${!gw.test_mode ? 'modo prueba' : 'modo producción'}`);
  };

  const saveCreds = async (gw: any) => {
    setSaving(gw.id);
    await supabase.from('payment_gateways').update({
      credentials: creds[gw.id] || {},
      commission_rate: parseFloat(commRates[gw.id] || '0') || 0,
      updated_at: new Date().toISOString(),
    }).eq('id', gw.id);
    setSaving(null);
    fetchAll();
    toast.success(`Configuración de ${gw.name} guardada`);
  };

  const toggleSecret = (key: string) => setShowSecrets(p => ({ ...p, [key]: !p[key] }));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Pasarelas de Pago</h2>
        <p className="text-xs text-muted-foreground mt-0.5">Configura las credenciales de cada pasarela. Activa modo prueba para desarrollo.</p>
      </div>

      {/* Currency / Fixer.io */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-primary" /> Tipo de Cambio y Fixer.io
        </h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">Tasa PEN/USD</label>
            <div className="flex gap-2">
              <input value={exchangeRate} onChange={e => setExchangeRate(e.target.value)} placeholder="3.72"
                className="flex-1 px-3 py-2 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary font-mono" />
              <button onClick={refreshRate} disabled={refreshingRate} title="Actualizar desde Fixer.io"
                className="p-2 border border-border rounded-lg hover:bg-muted text-muted-foreground transition-colors disabled:opacity-50">
                <RefreshCw className={cn('w-4 h-4', refreshingRate && 'animate-spin')} />
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">API Key de Fixer.io</label>
            <div className="relative">
              <input type={showSecrets['fixer'] ? 'text' : 'password'} value={fixerKey} onChange={e => setFixerKey(e.target.value)}
                placeholder="Tu API key de fixer.io"
                className="w-full px-3 py-2 pr-10 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary font-mono" />
              <button type="button" onClick={() => toggleSecret('fixer')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {showSecrets['fixer'] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
        <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground">
          Obtén tu API key gratuita en <span className="text-primary font-medium">fixer.io</span>. El tipo de cambio se actualiza automáticamente.
          Haz clic en el botón de recarga para obtener la tasa actual.
        </div>
        <button onClick={saveCurrencyConfig} disabled={savingCurrency}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50">
          {savingCurrency ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar
        </button>
      </div>

      {gateways.map(gw => {
        const hasCredentials = Object.values(gw.credentials || {}).some((v: any) => v && v.trim() !== '');
        return (
          <div key={gw.id} className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="p-4 border-b border-border flex items-center gap-4">
              <span className="text-3xl">{gw.logo}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-foreground">{gw.name}</span>
                  <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', gw.currency === 'USD' ? 'bg-blue-500/10 text-blue-600' : 'bg-green-500/10 text-green-600')}>{gw.currency}</span>
                  {hasCredentials && <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/10 text-green-600">Configurado</span>}
                  {!hasCredentials && <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-600">Sin configurar</span>}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{gw.description}</p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Prueba</span>
                  <button onClick={() => toggleTestMode(gw)}
                    className={cn('w-9 h-5 rounded-full relative transition-colors', gw.test_mode ? 'bg-blue-500' : 'bg-muted-foreground/30')}>
                    <div className={cn('w-3 h-3 bg-white rounded-full absolute top-1 transition-transform', gw.test_mode ? 'translate-x-5' : 'translate-x-1')} />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Activo</span>
                  <button onClick={() => toggleActive(gw)}
                    className={cn('w-9 h-5 rounded-full relative transition-colors', gw.is_active ? 'bg-primary' : 'bg-muted-foreground/30')}>
                    <div className={cn('w-3 h-3 bg-white rounded-full absolute top-1 transition-transform', gw.is_active ? 'translate-x-5' : 'translate-x-1')} />
                  </button>
                </div>
              </div>
            </div>
            <div className="p-4 space-y-3">
              {Object.entries(gw.credentials || {}).map(([key]) => {
                const secretKey = `${gw.id}-${key}`;
                const isSecret = key.includes('secret') || key.includes('private') || key.includes('token') || key.includes('password');
                return (
                  <div key={key}>
                    <label className="block text-xs font-medium text-foreground mb-1 capitalize">{key.replace(/_/g, ' ')}</label>
                    <div className="relative">
                      <input
                        type={isSecret && !showSecrets[secretKey] ? 'password' : 'text'}
                        value={creds[gw.id]?.[key] || ''}
                        onChange={e => setCreds(p => ({ ...p, [gw.id]: { ...p[gw.id], [key]: e.target.value } }))}
                        placeholder={`Ingresa ${key.replace(/_/g, ' ')}`}
                        className="w-full px-3 py-2 pr-10 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary transition-colors font-mono"
                      />
                      {isSecret && (
                        <button type="button" onClick={() => toggleSecret(secretKey)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                          {showSecrets[secretKey] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Tasa de comisión (%)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number" min="0" max="100" step="0.01"
                    value={commRates[gw.id] ?? '0'}
                    onChange={e => setCommRates(p => ({ ...p, [gw.id]: e.target.value }))}
                    className="w-28 px-3 py-2 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary font-mono"
                  />
                  <span className="text-xs text-muted-foreground">% por transacción</span>
                </div>
              </div>
              <button onClick={() => saveCreds(gw)} disabled={saving === gw.id}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50">
                {saving === gw.id ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Guardar configuración
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
