import { defineConfig } from "vite";

export default defineConfig({
  resolve: {
    alias: [
      {
        find: "onnxruntime-web/all",
        replacement: "onnxruntime-web/wasm"
      }
    ]
  },
  server: {
    host: "0.0.0.0",
    allowedHosts: true
  }
});
