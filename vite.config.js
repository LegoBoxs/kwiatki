import { defineConfig } from "vite";

// Względne ścieżki działają zarówno na koncie (user.github.io), jak i w podkatalogu (user.github.io/repo/).
export default defineConfig({
  base: "./",
});
