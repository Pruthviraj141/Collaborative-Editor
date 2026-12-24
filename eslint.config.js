import tseslint from "typescript-eslint";
export default tseslint.config(
  { ignores: ["dist/**", "worker-configuration.d.ts", ".agents/**"] },
  ...tseslint.configs.recommended,
  { rules: { "@typescript-eslint/no-explicit-any": "error" } }
);
