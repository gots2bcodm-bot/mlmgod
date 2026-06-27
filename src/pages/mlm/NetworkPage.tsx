import { useState, useRef, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Search, ZoomIn, ZoomOut, Users, TrendingUp, RotateCcw, List, Network, Award, DollarSign, X, UserCheck, Loader as Loader2, UserPlus, Mail, Copy, CircleCheck as CheckCircle, Send, Crown, Gem, Medal, Disc } from 'lucide-react';

interface TreeNode {
  id: string;
  name: string;
  rank: string;
  plan: string;
  volume: number;
  position?: string;
  email?: string;
  joined?: string;
  avatar_url?: string;
  status?: string;
  children: TreeNode[];
}

const rankConfig: Record<string, { bg: string; text: string; border: string; badge: React.ReactNode; label: string }> = {
  bronze:   { bg: 'bg-amber-700/10',   text: 'text-amber-700',  border: 'border-amber-700/40',  badge: <Medal className="w-4 h-4 text-amber-700" />, label: 'Bronce' },
  silver:   { bg: 'bg-slate-400/10',   text: 'text-slate-500',  border: 'border-slate-400/40',  badge: <Medal className="w-4 h-4 text-slate-500" />, label: 'Plata' },
  gold:     { bg: 'bg-yellow-500/10',  text: 'text-yellow-600', border: 'border-yellow-500/40', badge: <Award className="w-4 h-4 text-yellow-600" />, label: 'Oro' },
  platinum: { bg: 'bg-slate-300/10',   text: 'text-slate-400',  border: 'border-slate-300/40',  badge: <Disc className="w-4 h-4 text-slate-400" />, label: 'Platino' },
  diamond:  { bg: 'bg-cyan-400/10',    text: 'text-cyan-500',   border: 'border-cyan-400/40',   badge: <Gem className="w-4 h-4 text-cyan-500" />, label: 'Diamante' },
  crown:    { bg: 'bg-yellow-400/10',  text: 'text-yellow-500', border: 'border-yellow-400/40', badge: <Crown className="w-4 h-4 text-yellow-500" />, label: 'Corona' },
  heroico:  { bg: 'bg-orange-500/10',  text: 'text-orange-500', border: 'border-orange-500/40', badge: <Award className="w-4 h-4 text-orange-500" />, label: 'Heroico' },
};

function countNodes(node: TreeNode): number {
  return 1 + node.children.reduce((acc, c) => acc + countNodes(c), 0);
}

function flattenNodes(node: TreeNode, depth = 0): Array<TreeNode & { depth: number }> {
  const result: any[] = [{ ...node, depth }];
  node.children.forEach(c => result.push(...flattenNodes(c, depth + 1)));
  return result;
}

const NODE_W = 200;
const NODE_H = 120;
const V_GAP = 80;
const H_GAP = 40;

function calcLayout(node: TreeNode): { x: number; y: number; id: string; node: TreeNode; parentId?: string }[] {
  const results: any[] = [];

  // First pass: calculate subtree width for each node
  function subtreeWidth(n: TreeNode): number {
    if (n.children.length === 0) return NODE_W;
    const childrenWidth = n.children.reduce((sum, c) => sum + subtreeWidth(c), 0);
    const gaps = (n.children.length - 1) * H_GAP;
    return Math.max(NODE_W, childrenWidth + gaps);
  }

  // Second pass: place nodes centered above their children
  function place(n: TreeNode, centerX: number, y: number, parentId?: string) {
    results.push({ id: n.id, x: centerX - NODE_W / 2, y, node: n, parentId });
    if (n.children.length === 0) return;
    const widths = n.children.map(c => subtreeWidth(c));
    const totalW = widths.reduce((s, w) => s + w, 0) + (n.children.length - 1) * H_GAP;
    let startX = centerX - totalW / 2;
    n.children.forEach((child, i) => {
      const childCenterX = startX + widths[i] / 2;
      place(child, childCenterX, y + NODE_H + V_GAP, n.id);
      startX += widths[i] + H_GAP;
    });
  }
  place(node, 0, 0);
  return results;
}

function NodeCard({ node, isRoot, isHighlighted, onClick }: {
  node: TreeNode; isRoot: boolean; isHighlighted: boolean; onClick: () => void;
}) {
  const rc = rankConfig[node.rank] || rankConfig.bronze;
  return (
    <div
      onClick={onClick}
      className={cn(
        'absolute cursor-pointer select-none group',
        'bg-card rounded-2xl border-2 shadow-md hover:shadow-xl transition-all duration-200 hover:-translate-y-1',
        isHighlighted ? 'border-primary shadow-primary/20 shadow-lg' : rc.border,
        isRoot ? 'z-10' : 'z-0'
      )}
      style={{ width: NODE_W, height: NODE_H }}
    >
      {isRoot && <div className="absolute inset-0 rounded-2xl bg-primary/5 pointer-events-none" />}
      <div className="p-3 h-full flex flex-col justify-between">
        <div className="flex items-center gap-2.5">
          <div className="relative flex-shrink-0">
            {node.avatar_url ? (
              <img src={node.avatar_url} alt={node.name} className={cn('w-10 h-10 rounded-full object-cover border-2', rc.border)}
                onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
            ) : (
              <div className={cn('w-10 h-10 rounded-full border-2 flex items-center justify-center text-sm font-bold', rc.border, rc.bg, rc.text)}>
                {node.name.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 text-xs leading-none">{rc.badge}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-foreground truncate leading-tight">{node.name}</div>
            <div className={cn('text-xs font-medium truncate', rc.text)}>{rc.label}</div>
          </div>
        </div>
        {node.position && (
          <div className="absolute top-2 right-2">
            <span className={cn('text-xs font-bold px-1.5 py-0.5 rounded-md', node.position === 'left' ? 'bg-blue-500/20 text-blue-500' : 'bg-orange-500/20 text-orange-500')}>
              {node.position === 'left' ? 'IZQ' : 'DER'}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-foreground leading-none">Volumen</div>
            <div className="text-xs font-bold text-foreground">S/ {node.volume.toLocaleString()}</div>
          </div>
          <div className={cn('text-xs font-semibold px-2 py-0.5 rounded-full capitalize', rc.bg, rc.text)}>{node.plan}</div>
        </div>
        {node.children.length > 0 && (
          <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 bg-primary text-white text-xs font-bold px-2 py-0.5 rounded-full leading-none whitespace-nowrap">
            {node.children.length} afil.
          </div>
        )}
      </div>
    </div>
  );
}

function TreeCanvas({ data, search }: { data: TreeNode; search: string }) {
  const positions = calcLayout(data);
  const containerRef = useRef<HTMLDivElement>(null);
  const xs = positions.map(p => p.x);
  const ys = positions.map(p => p.y);
  const minX = Math.min(...xs) - 30;
  const maxX = Math.max(...xs) + NODE_W + 30;
  const minY = Math.min(...ys) - 20;
  const maxY = Math.max(...ys) + NODE_H + 20;
  const svgW = maxX - minX;
  const svgH = maxY - minY;

  const getInitialPan = useCallback(() => {
    const cw = containerRef.current?.clientWidth || 800;
    const rootPos = positions.find(p => !p.parentId);
    if (!rootPos) return { x: 0, y: 40 };
    const rootCenterX = (rootPos.x - minX) + NODE_W / 2;
    return { x: cw / 2 - rootCenterX * 0.9, y: 40 };
  }, [positions, minX]);

  const [zoom, setZoom] = useState(0.9);
  const [pan, setPan] = useState({ x: 0, y: 40 });
  const [isDragging, setIsDragging] = useState(false);
  const [selected, setSelected] = useState<TreeNode | null>(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, panX: 0, panY: 0 });

  useEffect(() => { setPan(getInitialPan()); }, [getInitialPan]);

  const highlighted = search
    ? positions.filter(p => p.node.name.toLowerCase().includes(search.toLowerCase())).map(p => p.id)
    : [];

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-node]')) return;
    dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y };
    setIsDragging(true);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if ((e.target as HTMLElement).closest('[data-node]')) return;
    if (e.touches.length !== 1) return;
    dragRef.current = { active: true, startX: e.touches[0].clientX, startY: e.touches[0].clientY, panX: pan.x, panY: pan.y };
    setIsDragging(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setPan({ x: dragRef.current.panX + dx, y: dragRef.current.panY + dy });
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (!dragRef.current.active || e.touches.length !== 1) return;
      e.preventDefault();
      const dx = e.touches[0].clientX - dragRef.current.startX;
      const dy = e.touches[0].clientY - dragRef.current.startY;
      setPan({ x: dragRef.current.panX + dx, y: dragRef.current.panY + dy });
    };
    const handleEnd = () => { dragRef.current.active = false; setIsDragging(false); };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleEnd);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, []);

  const resetView = () => { setZoom(0.9); setPan(getInitialPan()); };
  const posMap = Object.fromEntries(positions.map(p => [p.id, p]));

  return (
    <div className="relative">
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
        <button onClick={() => setZoom(z => Math.min(1.8, z + 0.1))} className="w-8 h-8 bg-card border border-border rounded-lg flex items-center justify-center hover:bg-muted text-muted-foreground transition-colors shadow-sm"><ZoomIn className="w-3.5 h-3.5" /></button>
        <button onClick={() => setZoom(z => Math.max(0.3, z - 0.1))} className="w-8 h-8 bg-card border border-border rounded-lg flex items-center justify-center hover:bg-muted text-muted-foreground transition-colors shadow-sm"><ZoomOut className="w-3.5 h-3.5" /></button>
        <button onClick={resetView} className="w-8 h-8 bg-card border border-border rounded-lg flex items-center justify-center hover:bg-muted text-muted-foreground transition-colors shadow-sm"><RotateCcw className="w-3.5 h-3.5" /></button>
      </div>
      <div className="absolute top-3 left-3 z-10 bg-card border border-border rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground shadow-sm">{Math.round(zoom * 100)}%</div>
      <div ref={containerRef} className="overflow-hidden rounded-xl bg-muted/30 border border-border touch-none" style={{ height: '60vh', minHeight: 400, cursor: isDragging ? 'grabbing' : 'grab' }} onMouseDown={handleMouseDown} onTouchStart={handleTouchStart} onWheel={e => { e.preventDefault(); setZoom(z => Math.max(0.3, Math.min(1.8, z - e.deltaY * 0.001))); }}>
        <div style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: '50% 20px', transition: isDragging ? 'none' : 'transform 0.1s' }}>
          <svg style={{ position: 'absolute', left: 0, top: 0, width: svgW, height: svgH, overflow: 'visible', pointerEvents: 'none' }} viewBox={`${minX} ${minY} ${svgW} ${svgH}`}>
            {positions.map(pos => {
              if (!pos.parentId) return null;
              const parent = posMap[pos.parentId];
              if (!parent) return null;
              const x1 = parent.x + NODE_W / 2, y1 = parent.y + NODE_H, x2 = pos.x + NODE_W / 2, y2 = pos.y, cy = (y1 + y2) / 2;
              const isH = highlighted.includes(pos.id) || highlighted.includes(pos.parentId);
              return <path key={pos.id} d={`M ${x1} ${y1} C ${x1} ${cy}, ${x2} ${cy}, ${x2} ${y2}`} fill="none" stroke={isH ? 'hsl(var(--primary))' : 'hsl(var(--border))'} strokeWidth={isH ? 2 : 1.5} opacity={search && !isH ? 0.25 : 1} />;
            })}
          </svg>
          <div style={{ position: 'relative', width: svgW, height: svgH }}>
            {positions.map(pos => (
              <div key={pos.id} data-node="true" style={{ position: 'absolute', left: pos.x - minX, top: pos.y - minY, opacity: search && !highlighted.includes(pos.id) ? 0.3 : 1, transition: 'opacity 0.2s' }}>
                <NodeCard node={pos.node} isRoot={!pos.parentId} isHighlighted={highlighted.includes(pos.id)} onClick={() => setSelected(pos.node)} />
              </div>
            ))}
          </div>
        </div>
      </div>
      {selected && (
        <div className="absolute top-12 left-3 z-20 w-56 bg-card border border-border rounded-xl shadow-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-foreground">Detalle del afiliado</span>
            <button onClick={() => setSelected(null)} className="text-muted-foreground hover:text-foreground"><X className="w-3.5 h-3.5" /></button>
          </div>
          {(() => {
            const rc = rankConfig[selected.rank] || rankConfig.bronze;
            const subtree = countNodes(selected) - 1;
            return (
              <>
                <div className="flex items-center gap-3 mb-3">
                  {selected.avatar_url ? (
                    <img src={selected.avatar_url} alt="" className={cn('w-12 h-12 rounded-full object-cover border-2', rc.border)} />
                  ) : (
                    <div className={cn('w-12 h-12 rounded-full border-2 flex items-center justify-center text-lg font-bold', rc.border, rc.bg, rc.text)}>{selected.name.charAt(0)}</div>
                  )}
                  <div><div className="text-sm font-bold text-foreground">{selected.name}</div><div className={cn('text-xs font-medium', rc.text)}>{rc.badge} {rc.label}</div></div>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between"><span className="text-muted-foreground">Plan</span><span className="font-medium text-foreground capitalize">{selected.plan}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Volumen</span><span className="font-bold text-foreground">S/ {selected.volume.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Posición</span><span className="font-medium text-foreground capitalize">{selected.position || 'Raíz'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Sub-red</span><span className="font-medium text-foreground">{subtree} afiliados</span></div>
                </div>
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
}

function MemberList({ data }: { data: TreeNode }) {
  const [search, setSearch] = useState('');
  const all = flattenNodes(data);
  const filtered = search ? all.filter(n => n.name.toLowerCase().includes(search.toLowerCase())) : all;
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar miembro..." className="w-full pl-9 pr-4 py-2.5 bg-muted border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary transition-colors" />
      </div>
      <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
        {filtered.map(node => {
          const rc = rankConfig[node.rank] || rankConfig.bronze;
          return (
            <div key={node.id} className="flex items-center gap-3 p-3 bg-card border border-border rounded-xl hover:border-primary/30 transition-colors">
              {node.avatar_url ? (
                <img src={node.avatar_url} alt={node.name} className={cn('w-10 h-10 rounded-full object-cover border-2 flex-shrink-0', rc.border)} />
              ) : (
                <div className={cn('w-10 h-10 rounded-full border-2 flex items-center justify-center text-sm font-bold flex-shrink-0', rc.border, rc.bg, rc.text)}>{node.name.charAt(0)}</div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2"><span className="text-sm font-semibold text-foreground truncate">{node.name}</span><span className="text-xs">{rc.badge}</span>{node.depth === 0 && <span className="text-xs bg-primary/10 text-primary px-1.5 rounded font-bold">TÚ</span>}</div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground"><span className={rc.text}>{rc.label}</span><span>·</span><span className="capitalize">{node.plan}</span><span>·</span><span>Nivel {node.depth}</span></div>
              </div>
              <div className="text-right flex-shrink-0"><div className="text-xs font-bold text-foreground">S/ {node.volume.toLocaleString()}</div><div className="text-xs text-muted-foreground">{node.children.length} afil.</div></div>
            </div>
          );
        })}
        {filtered.length === 0 && <div className="text-center py-8 text-muted-foreground text-sm">No se encontraron miembros</div>}
      </div>
    </div>
  );
}

// ── Add Referral Modal ──
function AddReferralModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const { user } = useAuthStore();
  const [mode, setMode] = useState<'invite' | 'direct'>('invite');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({ full_name: '', email: '', username: '', position: 'left' });

  const referralLink = `${window.location.origin}/registro?ref=${user?.referral_code || ''}`;

  // Auto-generate username from full_name
  useEffect(() => {
    if (form.full_name) {
      const auto = form.full_name.toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9_\s]/g, '')
        .trim().replace(/\s+/g, '_');
      setForm(p => ({ ...p, username: auto }));
    }
  }, [form.full_name]);

  const copyLink = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const sendInvite = async () => {
    if (!form.email) { toast.error('Ingresa un correo'); return; }
    setLoading(true);
    // Create a notification for the inviter that they sent an invite
    await supabase.from('notifications').insert({
      user_id: user?.id,
      title: 'Invitación enviada',
      message: `Enviaste una invitación a ${form.email}`,
      type: 'info',
    });
    toast.success(`Invitación enviada a ${form.email}`);
    setLoading(false);
    onAdded();
    onClose();
  };

  const addDirect = async () => {
    if (!form.full_name || !form.email) { toast.error('Completa nombre y correo'); return; }
    setLoading(true);
    // Auto-generate username if not provided
    const finalUsername = form.username || form.full_name.toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_\s]/g, '').trim().replace(/\s+/g, '_');
    const { data: result, error } = await supabase.rpc('add_referral_direct', {
      p_sponsor_id: user?.id,
      p_full_name: form.full_name,
      p_email: form.email,
      p_username: finalUsername,
      p_position: form.position,
    });
    if (error || (result && !(result as any).success)) {
      toast.error((result as any)?.error || error?.message || 'Error al crear el afiliado');
    } else {
      toast.success(`${form.full_name} agregado a tu red exitosamente`);
      onAdded();
      onClose();
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-primary" /> Agregar afiliado
          </h3>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted text-muted-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">
          {/* Mode tabs */}
          <div className="flex bg-muted rounded-lg p-1 gap-1 mb-5">
            <button onClick={() => setMode('invite')}
              className={cn('flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm font-medium transition-colors',
                mode === 'invite' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground')}>
              <Mail className="w-4 h-4" /> Invitar por enlace
            </button>
            <button onClick={() => setMode('direct')}
              className={cn('flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm font-medium transition-colors',
                mode === 'direct' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground')}>
              <UserPlus className="w-4 h-4" /> Agregar directo
            </button>
          </div>

          {mode === 'invite' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">Tu enlace de referido</label>
                <div className="bg-muted border border-border rounded-lg p-3">
                  <code className="text-xs text-foreground break-all">{referralLink}</code>
                </div>
              </div>
              <button onClick={copyLink}
                className="w-full flex items-center justify-center gap-2 bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
                {copied ? <><CheckCircle className="w-4 h-4" /> Copiado</> : <><Copy className="w-4 h-4" /> Copiar enlace</>}
              </button>
              <div className="border-t border-border pt-4">
                <label className="block text-xs font-medium text-foreground mb-1.5">O envía una invitación por correo</label>
                <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                  placeholder="correo@ejemplo.com"
                  className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary transition-colors" />
                <button onClick={sendInvite} disabled={loading}
                  className="w-full flex items-center justify-center gap-2 border border-border hover:bg-muted text-foreground py-2.5 rounded-lg text-sm font-medium transition-colors mt-2 disabled:opacity-50">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Enviar invitación
                </button>
              </div>
              <p className="text-xs text-muted-foreground text-center">
                Cuando alguien se registre con tu enlace, aparecerá automáticamente en tu árbol genealógico.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">Nombre completo *</label>
                <input value={form.full_name} onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))}
                  placeholder="Juan Pérez"
                  className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">Usuario <span className="text-muted-foreground/60">(auto-generado, editable)</span></label>
                <input value={form.username} onChange={e => setForm(p => ({ ...p, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') }))}
                  placeholder="Se genera automáticamente"
                  className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">Correo electrónico *</label>
                <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                  placeholder="juan@ejemplo.com"
                  className="w-full px-3 py-2.5 bg-muted border border-border rounded-lg text-sm text-foreground outline-none focus:border-primary transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">Posición en el árbol *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setForm(p => ({ ...p, position: 'left' }))}
                    className={cn('py-2.5 rounded-lg text-sm font-medium border-2 transition-colors',
                      form.position === 'left' ? 'border-blue-500 bg-blue-500/10 text-blue-500' : 'border-border text-muted-foreground')}>
                    Izquierda
                  </button>
                  <button onClick={() => setForm(p => ({ ...p, position: 'right' }))}
                    className={cn('py-2.5 rounded-lg text-sm font-medium border-2 transition-colors',
                      form.position === 'right' ? 'border-orange-500 bg-orange-500/10 text-orange-500' : 'border-border text-muted-foreground')}>
                    Derecha
                  </button>
                </div>
              </div>
              <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3">
                <p className="text-xs text-yellow-700 dark:text-yellow-300">
                  Se creará una cuenta con contraseña temporal "Temp123456!". El afiliado deberá cambiarla al iniciar sesión.
                </p>
              </div>
              <button onClick={addDirect} disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />} Agregar a mi red
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function NetworkPage() {
  const { user } = useAuthStore();
  const [viewMode, setViewMode] = useState<'tree' | 'list'>('tree');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<TreeNode | null>(null);
  const [rankFilter, setRankFilter] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  const isAdmin = user?.role === 'super_admin' || user?.role === 'admin';

  const fetchTree = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      if (isAdmin) {
        // Admin: fetch ALL profiles but build tree from current user as root
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, username, full_name, email, rank, plan, status, sponsor_id, binary_position, avatar_url, created_at')
          .order('created_at', { ascending: true });
        if (profiles && profiles.length > 0) {
          // Build tree starting from current admin user
          const tree = buildTreeFromProfiles(profiles, user.id);
          setData(tree);
        } else {
          setData({ id: 'empty', name: 'Sin datos', rank: 'bronze', plan: 'inicio', volume: 0, children: [] });
        }
      } else {
        const downline = await fetchDownline(user.id, 4);
        setData(downline || { id: user.id, name: user.full_name || user.username || 'Yo', rank: user.rank || 'bronze', plan: user.plan || 'inicio', volume: 0, children: [] });
      }
    } catch (e) {
      setData({ id: 'error', name: 'Error al cargar', rank: 'bronze', plan: 'inicio', volume: 0, children: [] });
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => { fetchTree(); }, [fetchTree]);

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>;
  }

  if (!data) return null;

  // Filter tree by rank
  const filteredData = rankFilter !== 'all' ? (() => {
    function filterNode(n: TreeNode): TreeNode | null {
      const filteredChildren = n.children.map(filterNode).filter(Boolean) as TreeNode[];
      if (n.rank === rankFilter || filteredChildren.length > 0) {
        return { ...n, children: filteredChildren };
      }
      return null;
    }
    return filterNode(data);
  })() : data;

  const totalNodes = countNodes(filteredData || data);
  const allMembers = flattenNodes(data);
  const statsByRank = allMembers.reduce((acc: Record<string, number>, n) => { acc[n.rank] = (acc[n.rank] || 0) + 1; return acc; }, {});

  const leftVolume = data.children.filter(c => c.position === 'left').reduce((s, c) => s + c.volume, 0);
  const rightVolume = data.children.filter(c => c.position === 'right').reduce((s, c) => s + c.volume, 0);
  const activeCount = allMembers.filter(n => n.status === 'active').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Árbol Genealógico</h1>
          <p className="text-muted-foreground text-sm mt-1">{isAdmin ? 'Visualiza toda la red de afiliados.' : 'Visualiza y gestiona tu red de afiliados.'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors">
            <UserPlus className="w-4 h-4" /> Agregar afiliado
          </button>
          {viewMode === 'tree' && (
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar..." className="pl-9 pr-4 py-2 bg-muted border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary transition-colors w-full sm:w-44" />
            </div>
          )}
          <div className="flex bg-muted rounded-xl p-1 gap-1">
            <button onClick={() => setViewMode('tree')} className={cn('flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors', viewMode === 'tree' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}><Network className="w-3.5 h-3.5" /> Árbol</button>
            <button onClick={() => setViewMode('list')} className={cn('flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors', viewMode === 'list' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}><List className="w-3.5 h-3.5" /> Lista</button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Total en red', value: totalNodes - 1, icon: Users, color: 'text-blue-500 bg-blue-500/10' },
          { label: 'Activos', value: activeCount, icon: UserCheck, color: 'text-green-500 bg-green-500/10' },
          { label: 'Vol. Izquierda', value: `S/ ${leftVolume.toLocaleString()}`, icon: TrendingUp, color: 'text-purple-500 bg-purple-500/10' },
          { label: 'Vol. Derecha', value: `S/ ${rightVolume.toLocaleString()}`, icon: DollarSign, color: 'text-orange-500 bg-orange-500/10' },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
            <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', s.color)}><s.icon className="w-5 h-5" /></div>
            <div className="min-w-0"><div className="text-lg font-bold text-foreground truncate">{s.value}</div><div className="text-xs text-muted-foreground">{s.label}</div></div>
          </div>
        ))}
      </div>

      {/* Rank filter + distribution */}
      <div className="bg-card border border-border rounded-xl p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-4"><Award className="w-4 h-4 text-primary" /><h3 className="text-sm font-semibold text-foreground">Distribución por rango</h3></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setRankFilter('all')} className={cn('flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors', rankFilter === 'all' ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground')}>Todos</button>
          {Object.entries(rankConfig).map(([key, rc]) => (
            <button key={key} onClick={() => setRankFilter(key)} className={cn('flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors', rankFilter === key ? 'border-primary bg-primary/10' : rc.border, rc.bg, rc.text)}>
              <span>{rc.badge}</span>{rc.label}<span className="font-bold px-1.5 py-0.5 rounded-full bg-white/10">{statsByRank[key] || 0}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main content */}
      {viewMode === 'tree' ? (
        <div className="bg-card border border-border rounded-xl p-3 sm:p-4">
          <TreeCanvas data={filteredData || data} search={search} />
          <div className="mt-4 pt-4 border-t border-border text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
            <span>Arrastra para mover</span><span>·</span><span>Scroll para zoom</span><span>·</span><span>Clic en un nodo para detalles</span>
          </div>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl p-4 sm:p-5">
          <MemberList data={data} />
        </div>
      )}

      {/* Add referral modal */}
      {showAddModal && (
        <AddReferralModal onClose={() => setShowAddModal(false)} onAdded={fetchTree} />
      )}
    </div>
  );
}

// ── DB helpers ──

function buildTreeFromProfiles(profiles: any[], rootId?: string): TreeNode {
  const map = new Map<string, TreeNode>();
  const profileToNode = (p: any): TreeNode => ({
    id: p.id, name: p.full_name || p.username || p.email, rank: p.rank || 'bronze',
    plan: p.plan || 'inicio', volume: 0, position: p.binary_position || undefined,
    email: p.email, avatar_url: p.avatar_url, status: p.status, children: [],
  });

  profiles.forEach(p => map.set(p.id, profileToNode(p)));

  // Build parent-child relationships
  profiles.forEach(p => {
    const node = map.get(p.id)!;
    if (p.sponsor_id && map.has(p.sponsor_id)) {
      map.get(p.sponsor_id)!.children.push(node);
    }
  });

  // Use rootId if provided, otherwise find the user with no sponsor
  let root: TreeNode | null = null;
  if (rootId && map.has(rootId)) {
    root = map.get(rootId)!;
  } else {
    profiles.forEach(p => {
      if (!p.sponsor_id && !root) {
        root = map.get(p.id) || null;
      }
    });
  }

  if (!root && profiles.length > 0) root = map.get(profiles[0].id) || null;
  if (!root) root = { id: 'empty', name: 'Sin datos', rank: 'bronze', plan: 'inicio', volume: 0, children: [] };

  const calcVolume = (node: TreeNode): number => {
    const childVol = node.children.reduce((s, c) => s + calcVolume(c), 0);
    node.volume = childVol + node.children.length * 100;
    return node.volume;
  };
  calcVolume(root);

  return root;
}

async function fetchDownline(userId: string, maxDepth: number): Promise<TreeNode | null> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, username, full_name, email, rank, plan, status, sponsor_id, binary_position, avatar_url')
    .eq('id', userId)
    .single();

  if (!profile) return null;

  const node: TreeNode = {
    id: profile.id, name: profile.full_name || profile.username || profile.email,
    rank: profile.rank || 'bronze', plan: profile.plan || 'inicio', volume: 0,
    position: profile.binary_position || undefined, avatar_url: profile.avatar_url,
    status: profile.status, children: [],
  };

  if (maxDepth <= 0) return node;

  const { data: children } = await supabase
    .from('profiles')
    .select('id, username, full_name, email, rank, plan, status, sponsor_id, binary_position, avatar_url')
    .eq('sponsor_id', userId);

  if (children && children.length > 0) {
    for (const child of children) {
      const childNode = await fetchDownline(child.id, maxDepth - 1);
      if (childNode) node.children.push(childNode);
    }
  }

  node.volume = node.children.reduce((s, c) => s + c.volume, 0) + node.children.length * 100;
  return node;
}
