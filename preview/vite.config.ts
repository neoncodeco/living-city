import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: at("."),
  publicDir: false,
  resolve: { alias: { "@": at("../src") } },
  plugins: [react(), tailwindcss(), viteSingleFile()],
  build: { outDir: at("../preview-dist"), emptyOutDir: true, target: "es2022" },
});
