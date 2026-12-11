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
      // `_` is used as the conventional name for intentionally omitted bindings
      // (destructuring rest patterns and unused callback parameters).
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
        },
      ],
    },
  },
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      ".next-verify/**",
      ".next-qa/**",
      ".github/modernize/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
    ],
  },
];

export default eslintConfig;
