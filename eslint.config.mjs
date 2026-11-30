import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    rules: {
      // The codebase uses `any` at data boundaries (API payloads); keep it visible
      // as a warning instead of failing the build.
      "@typescript-eslint/no-explicit-any": "warn",
      // These components intentionally sync external state (localStorage, cookies,
      // viewport) into React state on mount.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
    ],
  },
];

export default eslintConfig;
