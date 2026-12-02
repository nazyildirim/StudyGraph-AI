import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Backend adresi: varsayılan bu bilgisayar (localhost:8000).
// Backend başka bir bilgisayarda çalışıyorsa (ör. aynı Wi-Fi'deki arkadaşının bilgisayarı)
// PowerShell'de önce adresi ver, sonra çalıştır:
//   $env:BACKEND_URL="http://192.168.1.25:8000"; npm.cmd run dev:canli
const backend = process.env.BACKEND_URL || 'http://localhost:8000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // /api ile başlayan istekler FastAPI backend'ine yönlendirilir.
    // Böylece tarayıcı farklı adres (CORS) engeline takılmaz.
    proxy: {
      '/api': { target: backend, changeOrigin: true },
    },
  },
})
