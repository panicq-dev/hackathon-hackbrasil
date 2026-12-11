/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
const config = {
  packageManager: "npm",
  testRunner: "vitest",
  reporters: ["clear-text", "progress", "html"],
  coverageAnalysis: "perTest",
  mutate: [
    "src/lib/**/*.ts",
    "!src/lib/**/*.test.ts",
    "!src/lib/__fixtures__/**",
  ],
  vitest: {
    configFile: "vitest.config.ts",
  },
  thresholds: {
    high: 85,
    low: 70,
    break: 60,
  },
};

export default config;
