import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Em desenvolvimento a tela roda no Vite (porta 5173) e conversa
// com o servidor C# na 5080. Em produção o C# serve tudo junto.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:5080",
      "/uploads": "http://localhost:5080",
      "/hub": { target: "http://localhost:5080", ws: true },
    },
  },
  build: { outDir: "../server/wwwroot", emptyOutDir: true },
});
