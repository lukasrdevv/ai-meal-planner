import { createClient, type User } from '@supabase/supabase-js';

export function createSupabaseClient(url: string, publishableKey: string) {
  return createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function verifyAccessToken(
  url: string,
  publishableKey: string,
  token: string,
): Promise<User | null> {
  const supabase = createSupabaseClient(url, publishableKey);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    return null;
  }
  return data.user;
}
