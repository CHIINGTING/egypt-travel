import { CalendarDays, Ellipsis, Map as MapIcon, MapPinned, type LucideIcon } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useRealtimeSync } from '@/data/realtime'
import { cn } from '@/lib/utils'
import { StatusBanner } from './StatusBanner'

const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/', label: '地圖', icon: MapIcon, end: true },
  { to: '/itinerary', label: '行程', icon: CalendarDays },
  { to: '/regions', label: '區域', icon: MapPinned },
  { to: '/more', label: '更多', icon: Ellipsis },
]

/** 手機：底部導覽列；桌機（md 以上）：左側側邊欄 */
export function AppLayout() {
  useRealtimeSync()
  // 地圖首頁在桌機使用較寬的版面（地圖＋清單並排）
  const wide = useLocation().pathname === '/'

  return (
    <div className="min-h-svh md:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r bg-card md:flex">
        <div className="px-5 py-5 text-lg font-bold">埃及旅行 2027</div>
        <nav aria-label="主要導覽">
          <ul className="space-y-1 px-3">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium hover:bg-accent',
                      isActive && 'bg-accent text-accent-foreground',
                    )
                  }
                >
                  <Icon className="size-5" aria-hidden />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <div className="flex min-h-svh flex-col">
        <StatusBanner />
        <main
          className={cn(
            'mx-auto w-full flex-1',
            wide ? 'max-w-6xl' : 'max-w-3xl',
            'px-4 pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:px-8 md:pt-8 md:pb-10',
          )}
        >
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="主要導覽"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="grid grid-cols-4">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs text-muted-foreground',
                    isActive && 'font-semibold text-foreground',
                  )
                }
              >
                <Icon className="size-6" aria-hidden />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
