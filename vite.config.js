import { defineConfig, loadEnv } from "vite";
import { api } from "./server/store.js";
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    server: {
      fs: {
        deny: [
          ".env",
          ".env.*",
          "**/.data/**",
          "**/server/**",
          "**/db/**",
          "**/api/**",
          "**/.git/**",
          "*.pem",
          "*.crt",
        ],
      },
    },
    plugins: [
      {
        name: "shop-api",
        configureServer(server) {
          server.middlewares.use("/api", api);
        },
      },
    ],
  };
});
