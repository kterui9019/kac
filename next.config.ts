import type { NextConfig } from "next";
import { basePath } from "./src/app-path";
const config: NextConfig = {
  basePath,
  output: "export",
  distDir: process.env.KITCHENOPS_TEST_FIXTURES === "1" ? "out-e2e" : ".next",
  trailingSlash: true,
  devIndicators: false,
};
export default config;
