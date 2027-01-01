/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  turbopack: {
    resolveAlias: {
      // NotesBot uses CPU inference in a web worker, with local WASM assets.
      "onnxruntime-web/webgpu": "onnxruntime-web/wasm",
    },
  },
};

module.exports = nextConfig;
