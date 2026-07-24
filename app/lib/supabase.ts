import { createClient } from '@supabase/supabase-js'

const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()

export const isSupabaseConfigured = Boolean(projectUrl && publishableKey)

export const supabase =
  projectUrl && publishableKey
    ? createClient(projectUrl, publishableKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
        },
      })
    : null

export function createMatchChannel(matchId: string) {
  if (!supabase) return null

  return supabase.channel(`game:${matchId}:moves`, {
    config: {
      private: true,
    },
  })
}
