import type { Config } from "@react-router/dev/config";

export default {
  // Markup is server-rendered; every animation and the whole 3D stage boot
  // inside effects, so nothing touches window during SSR.
  ssr: true,
} satisfies Config;
