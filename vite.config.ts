import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [reactRouter()],
  // `~/*` comes from tsconfig paths, resolved natively by Vite.
  resolve: { tsconfigPaths: true },
  // three/gsap/lenis are large ESM graphs; pre-bundling keeps dev reloads quick.
  optimizeDeps: { include: ["three", "gsap", "gsap/ScrollTrigger", "lenis"] },
});
