import nextConfig from "eslint-config-next";

const eslintConfig = [
  ...nextConfig,
  {
    ignores: ["node_modules/**", "playwright-report/**", "test-results/**"],
  },
];

export default eslintConfig;
