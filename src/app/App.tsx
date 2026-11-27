import { defaultShouldDehydrateQuery } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { ItineraryPage } from '@/pages/ItineraryPage'
import { MorePage } from '@/pages/MorePage'
import { OverviewPage } from '@/pages/OverviewPage'
import { RegionsPage } from '@/pages/RegionsPage'
import { AppLayout } from './AppLayout'
import { CACHE_BUSTER, CACHE_MAX_AGE, createQueryClient, persister } from './query-client'

const queryClient = createQueryClient()

// GitHub Pages 沒有 SPA fallback，使用 HashRouter 避免重新整理時 404。
export function App() {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: CACHE_MAX_AGE,
        buster: CACHE_BUSTER,
        // app_settings（唯讀開關）不存進快取：重開網站時一律等重新讀取後才允許編輯
        dehydrateOptions: {
          shouldDehydrateQuery: (q) =>
            defaultShouldDehydrateQuery(q) && q.queryKey[1] !== 'app_settings',
        },
      }}
    >
      <HashRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="itinerary" element={<ItineraryPage />} />
            <Route path="regions" element={<RegionsPage />} />
            <Route path="more" element={<MorePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </PersistQueryClientProvider>
  )
}
