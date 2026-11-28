import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/net-pay-calculator/",
  plugins: [react()],
});

