// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";

const designPreview = process.env.TRAMA_DESIGN_PREVIEW === "1";

if (designPreview) {
  // Keep the brand review entirely separate from the live Supabase project.
  process.env.VITE_TRAMA_DESIGN_PREVIEW = "1";
  process.env.VITE_SUPABASE_URL = "https://trama-preview.invalid";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "design-preview-no-backend";
}

export default defineConfig({
  ...(process.env.VERCEL === "1" ? { nitro: { preset: "vercel" } } : {}),
  vite: {
    plugins: [mcpPlugin()],
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
