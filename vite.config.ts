import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { localCmsPlugin } from "./vite-plugin-local-cms";

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), localCmsPlugin()],
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
