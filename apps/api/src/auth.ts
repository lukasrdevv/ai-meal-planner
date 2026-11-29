import { createClient, type User } from '@supabase/supabase-js';

export function createSupabaseAnonClient(url: string, anonKey: string) {
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function verifyAccessToken(
  url: string,
  anonKey: string,
  token: string,
): Promise<User | null> {
  const supabase = createSupabaseAnonClient(url, anonKey);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    return null;
  }
  return data.user;
}
