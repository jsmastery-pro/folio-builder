import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import clerkNext from "@clerk/eslint-plugin/next";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Every page, route and Server Function needs an account unless its folder is listed
  // as public. Each one protects itself with `await auth.protect()`; the proxy doesn't.
  {
    plugins: { "@clerk/next": clerkNext },
    rules: {
      "@clerk/next/require-auth-protection": [
        "error",
        {
          protected: ["**"],
          public: [
            "app", // the landing page and the root layout
            "app/s/**", // published sites
            "app/pricing/**", // plans; checkout asks you to sign in
            "app/api/views/**", // the view counter on published sites
            "app/sign-in/**",
            "app/sign-up/**",
            "app/dev/**", // dev-only test pages, 404 in production
            "app/api/dev/**",
          ],
        },
      ],
    },
  },
  // Analytics go through lib/analytics only, so every event is defined in one typed file.
  {
    files: ["**/*.{ts,tsx,js,jsx,mjs}"],
    ignores: ["lib/analytics/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "posthog-js", message: "Use lib/analytics/client instead." },
            { name: "posthog-node", message: "Use lib/analytics/server instead." },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
