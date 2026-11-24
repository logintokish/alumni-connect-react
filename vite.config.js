import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  // Relative asset URLs so the build works on GitHub Pages and Vercel.
  base: "./",
});
