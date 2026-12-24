import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "node:path";
import fs from "node:fs";
import { createHash } from "node:crypto";
import review from "./api/review.mjs";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "GROQ_");
  return {
    server: { host: "localhost", port: 8080 },
    build: { target: ["es2020", "safari15"] },
    resolve: { alias: { "@": path.resolve(__dirname, "src") } },
    plugins: [
      react(),
      {
        name: "rebirth-offline",
        configureServer(server) {
          server.middlewares.use("/api/review", (req, res) =>
            review(req, res, env),
          );
        },
        configurePreviewServer(server) {
          server.middlewares.use("/api/review", (req, res) =>
            review(req, res, env),
          );
        },
        writeBundle(options, bundle) {
          const file = path.join(options.dir!, "sw.js");
          const assets = Object.keys(bundle)
            .filter((k) => /\.(js|css)$/.test(k))
            .map((k) => "/" + k);
          const worker = fs
            .readFileSync("public/sw.js", "utf8")
            .replace(
              '"BUILD_ASSETS"',
              assets.map((a) => JSON.stringify(a)).join(","),
            );
          fs.writeFileSync(
            file,
            worker.replace(
              "BUILD_ID",
              createHash("sha256").update(worker).digest("hex").slice(0, 16),
            ),
          );
        },
      },
    ],
  };
});
