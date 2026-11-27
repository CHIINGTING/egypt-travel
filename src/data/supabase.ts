import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// 前端只能使用 Publishable Key（本來就是公開的）。
// 絕不可在此使用任何高權限金鑰或 DB 連線字串。
const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

function createSupabaseClient(): SupabaseClient | null {
  if (!url || !publishableKey) {
    console.warn(
      '[supabase] 缺少 VITE_SUPABASE_URL 或 VITE_SUPABASE_PUBLISHABLE_KEY，資料功能停用。請參考 .env.example 建立 .env.local。',
    )
    return null
  }
  // 本專案不使用登入：關閉 session 保存與自動更新 token
  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

/**
 * Supabase client。環境變數缺少時為 null。
 * 頁面與元件不得直接使用，所有資料存取都必須經過 src/data/repo.ts。
 */
export const supabase: SupabaseClient | null = createSupabaseClient()

export const isSupabaseConfigured = supabase !== null
