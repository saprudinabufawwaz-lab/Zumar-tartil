import wasmModuleUrl from "./tilawa/runtime/ort/1.30.0/ort-wasm-simd-threaded.mjs?url";
import wasmBinaryUrl from "./tilawa/runtime/ort/1.30.0/ort-wasm-simd-threaded.wasm?url";

export const tilawaWasmPaths = {
  mjs: wasmModuleUrl,
  wasm: wasmBinaryUrl
};
