/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  webpack(config, { isServer, webpack }) {
    // Use the prebuilt PDF.js module in the client bundle.
    config.resolve.alias["pdfjs-dist$"] = require.resolve("pdfjs-dist/build/pdf.min.mjs");
    // Only the microphone demo uses ONNX. Ship the smaller CPU runtime in its worker.
    if (isServer) {
      config.plugins.push(new webpack.IgnorePlugin({ resourceRegExp: /^\.\/(?:transcribe|audio)\.worker\.js$/ }));
    } else {
      config.resolve.alias["onnxruntime-web$"] = "onnxruntime-web/wasm";
      config.resolve.alias["ort-assets"] = require("path").dirname(require.resolve("onnxruntime-web"));
      // Keep the ONNX runtime modules outside the classic script minifier.
      config.plugins.push(compiler => {
        compiler.hooks.compilation.tap("OnnxAssets", compilation => {
          compilation.hooks.processAssets.tap("OnnxAssets", assets => {
            for (const name of Object.keys(assets)) {
              if (/^static\/media\/ort[.-].+\.mjs$/.test(name)) {
                compilation.updateAsset(name, assets[name], { minimized: true });
              }
            }
          });
        });
      });
    }
    return config;
  },
};

module.exports = nextConfig;
