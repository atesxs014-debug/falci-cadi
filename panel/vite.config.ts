import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
// Panel, paylaşım sitesiyle aynı Cloudflare Worker'da /panel/ altında yayınlanır.
export default defineConfig({ plugins: [react()], base: "/panel/", build: { outDir: "../web/panel", emptyOutDir: true } });
