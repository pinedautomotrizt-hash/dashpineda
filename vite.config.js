import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Backend al que el preview reenvia /api. Se puede cambiar con API_PROXY_TARGET.
const API_PROXY_TARGET = process.env.API_PROXY_TARGET || 'https://reportepineda-production.up.railway.app';

export default defineConfig({
  plugins: [react()],
  preview: {
    host: true,
    // Railway sirve el preview detras de su propio dominio (Host header
    // distinto de localhost); sin esto, vite preview responde 403 a todo.
    allowedHosts: ['.up.railway.app'],
    // El navegador llama a /api en el mismo dominio del dashboard y el preview
    // lo reenvia al backend. Asi las cookies de sesion son del propio sitio:
    // Safari (iPhone/iPad) bloquea las cookies de otro dominio y sin esto no
    // se puede iniciar sesion. Requiere VITE_API_URL=/api en Railway.
    proxy: {
      '/api': { target: API_PROXY_TARGET, changeOrigin: true, secure: true },
    },
  },
});
