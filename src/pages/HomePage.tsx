import { Button } from '@/components/ui/button'
import { isSupabaseConfigured } from '@/data/supabase'

export function HomePage() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-screen-sm flex-col justify-center gap-6 px-4 py-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">埃及旅行 2027</h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          網站建置中。行程、交通、住宿等功能完成後，會陸續在這裡開放給旅伴一起編輯。
        </p>
      </header>

      <section className="rounded-lg border bg-card p-4 text-card-foreground">
        <h2 className="text-base font-semibold">目前狀態</h2>
        <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
          <li>前端框架：已建立</li>
          <li>資料庫連線：{isSupabaseConfigured ? '已設定' : '尚未設定'}</li>
        </ul>
      </section>

      <div>
        <Button size="lg" className="min-h-11 w-full sm:w-auto" disabled>
          敬請期待
        </Button>
      </div>
    </main>
  )
}
