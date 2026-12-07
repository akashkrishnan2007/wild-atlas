import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      ".next-build/**",
      ".open-next/**",
      ".wrangler/**",
      ".firecrawl/**",
      ".vercel/**",
      "out/**",
      "build/**",
      "public/**",
      "next-env.d.ts",
      "lib/scout/**",
      // Legacy one-off local scripts, kept for reference, not part of the app.
      "run-migrate.js",
      "test-db.js",
      "list-tables.js",
      "playwright-test/**",
    ],
  },
  {
    files: ["lib/scout/**/*.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
];

export default eslintConfig;
