import { describe, expect, it } from 'vitest'
import { editState } from './use-can-edit'

const settings = (read_only: boolean) => ({
  id: 1,
  read_only,
  write_limit_per_minute: 600,
  max_rows_per_table: 5000,
  updated_at: '2026-11-28T00:00:00+00:00',
})

describe('editState', () => {
  it('線上、非唯讀 → 可編輯', () => {
    expect(editState({ configured: true, online: true, settings: settings(false) })).toEqual({
      canEdit: true,
      reason: null,
    })
  })

  it('唯讀開關開啟 → 停用', () => {
    expect(editState({ configured: true, online: true, settings: settings(true) }).reason).toBe(
      'read_only',
    )
  })

  it('離線 → 停用（即使快取中的設定不是唯讀）', () => {
    expect(editState({ configured: true, online: false, settings: settings(false) })).toEqual({
      canEdit: false,
      reason: 'offline',
    })
  })

  it('尚未取得 app_settings → 停用', () => {
    expect(editState({ configured: true, online: true, settings: undefined }).reason).toBe(
      'checking',
    )
  })

  it('沒有設定資料庫 → 停用', () => {
    expect(editState({ configured: false, online: true, settings: settings(false) }).reason).toBe(
      'not_configured',
    )
  })
})
