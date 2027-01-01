import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  {
    // These new React Compiler diagnostics are advisory for the existing
    // imperative canvas and audio integrations. Keep the hook rules enforced.
    files: ["components/*.js", "pages/*.js"],
    rules: {
      "react-hooks/immutability": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);
