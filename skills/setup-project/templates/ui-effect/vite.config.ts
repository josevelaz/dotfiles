import stylex from "@stylexjs/unplugin/vite";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root,
  plugins: [
    stylex({
      useCSSLayers: true,
      unstable_moduleResolution: { type: "commonJS", rootDir: root },
    }),
  ],
  build: {
    target: "es2022",
  },
});
