import next from "eslint-config-next/core-web-vitals";
import ts from "typescript-eslint";
export default [
  {
    ignores: ["**/dist/**", "**/.next/**", "**/next-env.d.ts", "**/.turbo/**"],
  },
  ...next.map((c) => ({
    ...c,
    files: ["apps/web/**/*.{ts,tsx}", "packages/ui/**/*.tsx"],
    settings: { ...c.settings, next: { rootDir: "apps/web/" } },
  })),
  ...ts.configs.recommended.map((c) => ({
    ...c,
    files: ["apps/api/**/*.ts", "packages/**/*.ts"],
  })),
];
