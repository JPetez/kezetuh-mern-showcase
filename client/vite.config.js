import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* In development (npm run dev) Vite serves the React app and passes the API, photos and pictures to
   the Express server on :4000. The build goes to dist/, with its own files under /app/ so they never mix
   with the site's pictures under /assets/. */
export default defineConfig({
  plugins: [react()],
  build: { target: 'es2022', assetsDir: 'app', rollupOptions: { input: { main: 'index.html', admin: 'admin.html' } } },
  server: {
    port: 5173,
    fs: { allow: ['..'] },
    proxy: {
      '/api': 'http://localhost:4000',
      '/assets': 'http://localhost:4000',
      '/media': 'http://localhost:4000',
      '/admin': 'http://localhost:4000'
    }
  }
});
