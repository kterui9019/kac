import type { NextConfig } from "next";
const config: NextConfig = {
  output: "export",
  distDir: process.env.KITCHENOPS_TEST_FIXTURES === "1" ? "out-e2e" : ".next",
  trailingSlash: true,
  devIndicators: false,
};
export default config;
