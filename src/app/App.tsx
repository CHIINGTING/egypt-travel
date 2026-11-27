import { HashRouter, Route, Routes } from 'react-router'
import { HomePage } from '@/pages/HomePage'

// GitHub Pages 沒有 SPA fallback，使用 HashRouter 避免重新整理時 404。
export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
    </HashRouter>
  )
}
