import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { localCmsPlugin } from "./vite-plugin-local-cms";

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), localCmsPlugin()],
  server: {
    watch: {
      ignored: [
        "**/ZATO_PV.webm",
        "**/Z.A.T.O.  I Love the World and Everything In It/**",
        "**/zato2.jpg",
        "**/cnblogs_blog_*.zip",
        "**/public/generated/**",
        "**/dist/**",
      ],
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
