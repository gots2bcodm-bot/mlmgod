import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export interface Plan {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  currency: string;
  features: string[];
  badge: string | null;
  is_popular: boolean;
  is_active: boolean;
  is_free: boolean;
  sort_order: number;
  trial_days: number;
}

export interface Rank {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  bg_color: string;
  border_color: string;
  bonus: number;
  min_affiliates: number;
  min_volume: number;
  sort_order: number;
  is_active: boolean;
}

interface ConfigState {
  plans: Plan[];
  ranks: Rank[];
  currency: string;
  currencySymbol: string;
  exchangeRate: number;
  company: Record<string, string>;
  loading: boolean;
  refresh: () => Promise<void>;
}

const ConfigContext = createContext<ConfigState>({
  plans: [],
  ranks: [],
  currency: 'PEN',
  currencySymbol: 'S/',
  exchangeRate: 3.72,
  company: {},
  loading: true,
  refresh: async () => {},
});

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [currency, setCurrency] = useState('PEN');
  const [currencySymbol, setCurrencySymbol] = useState('S/');
  const [exchangeRate, setExchangeRate] = useState(3.72);
  const [company, setCompany] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) {
      console.warn('Supabase not configured, skipping config load');
      setLoading(false);
      return;
    }

    try {
      console.log('Loading config from Supabase...');
      const [plansRes, ranksRes, configRes] = await Promise.all([
        supabase.from('plans').select('*').order('sort_order'),
        supabase.from('ranks').select('*').order('sort_order'),
        supabase.from('system_config').select('key, value'),
      ]);

      console.log('Plans response:', plansRes);
      console.log('Ranks response:', ranksRes);
      console.log('Config response:', configRes);

      if (plansRes.error) {
        console.error('Error loading plans:', plansRes.error);
      }
      if (ranksRes.error) {
        console.error('Error loading ranks:', ranksRes.error);
      }
      if (configRes.error) {
        console.error('Error loading config:', configRes.error);
      }

      if (plansRes.data) {
        console.log('Loaded plans:', plansRes.data.length);
        setPlans(plansRes.data.map((p: any) => ({
          ...p,
          features: Array.isArray(p.features) ? p.features : JSON.parse(p.features || '[]'),
        })));
      }
      if (ranksRes.data) {
        console.log('Loaded ranks:', ranksRes.data.length);
        setRanks(ranksRes.data as Rank[]);
      }
      if (configRes.data) {
        console.log('Loaded config:', configRes.data.length);
        const map: Record<string, string> = {};
        configRes.data.forEach((r: any) => { map[r.key] = r.value; });
        if (map.default_currency) setCurrency(map.default_currency);
        if (map.currency_symbol) setCurrencySymbol(map.currency_symbol);
        if (map.exchange_rate_usd) setExchangeRate(parseFloat(map.exchange_rate_usd));
        setCompany(map);
      }
    } catch (error) {
      console.error('Failed to load config:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setLoading(false);
    }, 5000);

    refresh();

    if (!isSupabaseConfigured) {
      clearTimeout(timeoutId);
      return;
    }

    // Real-time subscriptions
    const plansChannel = supabase.channel('plans-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'plans' }, () => refresh())
      .subscribe();

    const ranksChannel = supabase.channel('ranks-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ranks' }, () => refresh())
      .subscribe();

    const configChannel = supabase.channel('config-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'system_config' }, () => refresh())
      .subscribe();

    return () => {
      clearTimeout(timeoutId);
      supabase.removeChannel(plansChannel);
      supabase.removeChannel(ranksChannel);
      supabase.removeChannel(configChannel);
    };
  }, [refresh]);

  return (
    <ConfigContext.Provider value={{ plans, ranks, currency, currencySymbol, exchangeRate, company, loading, refresh }}>
      {children}
    </ConfigContext.Provider>
  );
}

export function useConfig() {
  return useContext(ConfigContext);
}

export function formatPrice(amount: number, currency: string, symbol: string, rate: number) {
  if (currency === 'USD') {
    const usd = Math.round(amount / rate);
    return `USD ${usd}`;
  }
  return `${symbol} ${amount}`;
}
