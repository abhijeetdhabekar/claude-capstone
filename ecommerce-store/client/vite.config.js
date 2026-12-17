import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const serverEnvDirectory = fileURLToPath(new URL('../server', import.meta.url));

export default defineConfig(({ mode }) => {
  const serverEnv = loadEnv(mode, serverEnvDirectory, 'PORT');
  const apiPort = process.env.PORT || serverEnv.PORT || '5000';

  return {
    plugins: [react()],
    server: {
      port: 5173,
      host: true,
      proxy: {
        '/api': {
          target: `http://localhost:${apiPort}`,
          changeOrigin: true
        }
      }
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/test/setup.js',
      css: false
    }
  };
});
