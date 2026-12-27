import { defineConfig } from "vite";

// Brauzerda ishlab ko'rish uchun: saytga so'rovlar shu proksi orqali o'tadi (CORS bo'lmasligi uchun).
export default defineConfig({
  base: "./",
  server: {
    proxy: {
      "/__sayt": {
        target: "https://nodirabegimntm.uz",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/__sayt/, ""),
      },
    },
  },
});
