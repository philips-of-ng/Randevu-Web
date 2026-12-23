import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");

  // A production bundle without an API URL would call the wrong server, so refuse to build it.
  if (command === "build" && !env.VITE_API_URL) {
    throw new Error(
      "VITE_API_URL is not set. Set it to the API base URL (e.g. https://api.example.com/api) before building.",
    );
  }

  return {
    // Served from the root of its own domain. Sign-out, share links, checkout
    // return URLs and the API's email links all assume "/".
    base: "/",
    plugins: [react(), tailwindcss()],
    server: {
      port: 3000,
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
