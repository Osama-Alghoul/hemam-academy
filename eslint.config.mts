import type { Linter } from "eslint";
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import pluginReact from "eslint-plugin-react";
import pluginImport from "eslint-plugin-import";
import { defineConfig } from "eslint/config";

const sharedRules: Linter.RulesRecord = {
  curly: ["error", "all"],
  // react/jsx-filename-extension is omitted: its implementation still calls
  // context.getFilename(), an API ESLint 10 removed outright, so enabling it
  // crashes the entire lint run rather than reporting a violation. No newer
  // eslint-plugin-react release fixes this (7.37.5 is current/latest).
  "react/jsx-props-no-spreading": "off",
  "react/require-default-props": "off",
  "import/no-cycle": ["warn", { ignoreExternal: true }],
  "import/extensions": [
    "error",
    { js: "never", ts: "never", tsx: "never", json: "ignorePackages" },
  ],
  "import/prefer-default-export": "off",
  "no-nested-ternary": "off",
};

export default defineConfig([
  { ignores: [".next/**", "node_modules/**"] },
  {
    files: ["**/*.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
    plugins: { js },
    extends: ["js/recommended"],
    languageOptions: { globals: globals.browser },
  },
  tseslint.configs.recommended,
  pluginReact.configs.flat.recommended,
  pluginReact.configs.flat["jsx-runtime"],
  { settings: { react: { version: "19.2.4" } } },
  {
    files: ["**/*.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
    plugins: { import: pluginImport },
    rules: sharedRules,
  },
]);
