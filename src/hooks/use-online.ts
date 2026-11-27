import { onlineManager } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'

/** 是否在線上（與 TanStack Query 使用同一個判斷，離線時 query 會暫停、顯示快取） */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => onlineManager.subscribe(onChange),
    () => onlineManager.isOnline(),
    () => true,
  )
}
