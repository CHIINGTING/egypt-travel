/// <reference types="vitest/config" />
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

// GitHub Pages 部署在 https://<user>.github.io/egypt-travel/，因此預設 base 為 repo 名稱。
// 需要其他路徑（例如自訂網域用 "/"）時，以 VITE_BASE 覆寫。
const base = process.env.VITE_BASE || '/egypt-travel/'

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './src'),
    },
  },
  test: {
    environment: 'node',
    // 整合測試（需要本機 Supabase）不放在預設的 npm test：用 npm run test:integration 執行
    include: process.env.INTEGRATION
      ? ['src/**/*.integration.test.ts']
      : ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
    exclude: process.env.INTEGRATION ? [] : ['**/node_modules/**', 'src/**/*.integration.test.ts'],
  },
})
