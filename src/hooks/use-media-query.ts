import { useSyncExternalStore } from 'react'

/** CSS media query 是否符合（沒有 matchMedia 的環境回傳 false） */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {}
      const mql = window.matchMedia(query)
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
    () => (typeof window !== 'undefined' && window.matchMedia?.(query).matches) || false,
    () => false,
  )
}

/** 桌機寬度（md 以上）：表單用 Dialog；以下用 Drawer */
export const useIsDesktop = () => useMediaQuery('(min-width: 768px)')
