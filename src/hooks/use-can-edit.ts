import { useAppSettings } from '@/data/queries'
import { isSupabaseConfigured } from '@/data/supabase'
import type { AppSettings } from '@/schema'
import { useOnline } from './use-online'

export type EditBlockReason = 'not_configured' | 'offline' | 'read_only' | 'checking'

export interface EditState {
  canEdit: boolean
  reason: EditBlockReason | null
}

/**
 * 是否可以編輯：沒有設定資料庫、離線、唯讀開關開啟、尚未確認唯讀狀態時都不可編輯。
 * （資料庫 trigger 仍會擋下唯讀期間的寫入；這裡讓介面先停用按鈕。）
 */
export function editState(input: {
  configured: boolean
  online: boolean
  settings: AppSettings | null | undefined
}): EditState {
  if (!input.configured) return { canEdit: false, reason: 'not_configured' }
  if (!input.online) return { canEdit: false, reason: 'offline' }
  if (input.settings?.read_only) return { canEdit: false, reason: 'read_only' }
  if (!input.settings) return { canEdit: false, reason: 'checking' }
  return { canEdit: true, reason: null }
}

export function useCanEdit(): EditState {
  const online = useOnline()
  const settings = useAppSettings()
  return editState({ configured: isSupabaseConfigured, online, settings: settings.data })
}
