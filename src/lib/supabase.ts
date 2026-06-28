import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

let supabaseInstance: SupabaseClient;

if (supabaseUrl && supabaseAnonKey) {
  supabaseInstance = createClient(supabaseUrl, supabaseAnonKey);
} else {
  console.warn('Missing Supabase environment variables. Using dummy client.');
  supabaseInstance = createClient('https://placeholder.supabase.co', 'placeholder-key');
}

export const supabase = supabaseInstance;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export type UserRole = 'super_admin' | 'admin' | 'inspector' | 'user' | 'support';
export type MlmRank = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'crown';
export type MlmPlan = 'inicio' | 'pro' | 'elite';
export type UserStatus = 'active' | 'suspended' | 'pending' | 'inactive';

export interface Profile {
  id: string;
  username: string;
  full_name: string;
  email: string;
  phone?: string;
  avatar_url?: string;
  role: UserRole;
  status: UserStatus;
  rank: MlmRank;
  plan: MlmPlan;
  referral_code?: string;
  sponsor_id?: string;
  force_password_change: boolean;
  email_confirmed: boolean;
  created_at: string;
  updated_at: string;
}
