import path from "node:path";
import { fileURLToPath } from "node:url";
import { withWorkflow } from "workflow/next";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: __dirname,
  transpilePackages: ["@webcrawl/mcp", "@webcrawl/client"],
  serverExternalPackages: ["impit", "@vercel/sandbox", "pg", "nodemailer", "@firecrawl/pdf-inspector", "officeparser", "stripe"],
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      "@webcrawl/client": path.join(__dirname, "packages/client/src/index.ts"),
      "@webcrawl/mcp": path.join(__dirname, "packages/mcp/src/index.ts"),
    };
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias || {}),
      ".js": [".ts", ".tsx", ".js"],
    };
    return config;
  },
};

export default withWorkflow(nextConfig);
