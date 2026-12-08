import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// HTTPS zaroori hai (phone me camera ke liye). /api ko backend (http) par proxy karte hain,
// isse mixed-content ka issue nahi aata.
export default defineConfig({
  plugins: [react(), basicSsl()],
  server: {
    host: true,
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:5000', xfwd: true } }, // xfwd: backend ko asli client IP milti hai
  },
});
