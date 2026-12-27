import tseslint from "typescript-eslint";
export default tseslint.config(
  { ignores: ["dist/**", "worker-configuration.d.ts", ".agents/**", "demo-video/node_modules/**", "demo-video/out/**"] },
  ...tseslint.configs.recommended,
  { rules: { "@typescript-eslint/no-explicit-any": "error" } }
);
