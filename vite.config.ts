import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        manage: resolve(__dirname, "manage.html"),
        popup: resolve(__dirname, "popup.html"),
      },
    },
  },
});
