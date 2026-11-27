// TanStack Query + IndexedDB 持久化（ARCHITECTURE §4.5）：開啟網站先顯示快取，再背景更新。
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { QueryClient } from '@tanstack/react-query'
import { del, get, set } from 'idb-keyval'
import { isRepoError } from '@/data/errors'

const DAY = 24 * 60 * 60 * 1000
/**
 * 快取保存期限：涵蓋整段旅程（18 天）。也用作 gcTime。
 * 不可超過 setTimeout 的上限（2^31 − 1 ms ≈ 24.8 天），否則計時器溢位會立刻觸發，
 * 沒有被畫面使用的 query（以及剛從 IndexedDB 還原的 query）會馬上被回收。
 */
export const CACHE_MAX_AGE = 21 * DAY
/** 資料結構變更時修改，讓舊快取失效 */
export const CACHE_BUSTER = 'schema-v3'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30 * 1000,
        // 必須 >= persister 的 maxAge，否則快取還沒寫進 IndexedDB 就被回收
        gcTime: CACHE_MAX_AGE,
        // 網路錯誤重試；驗證、唯讀等錯誤重試也不會成功
        retry: (count, error) => count < 2 && (!isRepoError(error) || error.kind === 'network'),
      },
      mutations: { retry: false },
    },
  })
}

export const persister = createAsyncStoragePersister({
  storage: {
    getItem: (key) => get<string>(key).then((v) => v ?? null),
    setItem: (key, value) => set(key, value),
    removeItem: (key) => del(key),
  },
  key: 'egypt-travel-query-cache',
  throttleTime: 1000,
})
