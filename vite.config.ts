import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

function buildLocalProxyOptions(target: string) {
  return {
    target,
    changeOrigin: true,
    secure: false,
    configure: (proxy: any) => {
      proxy.on('proxyReq', (proxyReq: any, req: any) => {
        const reqOrigin = req?.headers?.origin;
        const reqHost = req?.headers?.host;
        // Rewrite same-origin LAN dev Origin/Referer (e.g. http://10.169.138.63:3000) to proxy target
        // so Spring Boot CORS does not misclassify Vite proxy traffic as cross-origin 403.
        if (
          typeof reqOrigin === 'string' &&
          typeof reqHost === 'string' &&
          (reqOrigin === `http://${reqHost}` || reqOrigin === `https://${reqHost}`)
        ) {
          proxyReq.setHeader('origin', target);
          if (typeof req?.headers?.referer === 'string') {
            proxyReq.setHeader('referer', `${target}/`);
          }
        }
      });
    },
  };
}

export default defineConfig(() => {
  const apiTarget = 'http://127.0.0.1:8080';
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      open: true,
      allowedHosts: true as true,
      proxy: {
        '/api': buildLocalProxyOptions(apiTarget),
        '/uploads': buildLocalProxyOptions(apiTarget),
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâ€”file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
