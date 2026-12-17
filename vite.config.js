import { defineConfig } from "vite";

export default defineConfig({
  base: "/photo-webp/",
  worker: {
    format: "es",
  },
});
