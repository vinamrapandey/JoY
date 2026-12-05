import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    envDir: '..',
    plugins: [react(), tailwindcss()],
    server: {
        port: 5173,
        proxy: {
            '/api': {
                target: process.env.PROXY_BACKEND_URL || process.env.VITE_API_URL || 'http://localhost:8000',
                changeOrigin: true,
                secure: false,
            },
            '/auth': {
                target: process.env.PROXY_BACKEND_URL || process.env.VITE_API_URL || 'http://localhost:8000',
                changeOrigin: true,
                secure: false,
            },
        },
    },
});
