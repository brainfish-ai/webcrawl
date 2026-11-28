import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withWorkflow } from "workflow/next";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

/** Bake the dependency version into the Next bundle (Vercel functions have no package.json on disk). */
function readWebcrawlEngineVersion() {
  try {
    return String(require("./node_modules/webcrawl/package.json").version || "unknown");
  } catch {
    return "unknown";
  }
}

const WEBCRAWL_ENGINE_VERSION = readWebcrawlEngineVersion();

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: __dirname,
  transpilePackages: ["@webcrawl/mcp", "@webcrawl/client"],
  serverExternalPackages: ["impit", "@vercel/sandbox", "pg", "nodemailer", "@firecrawl/pdf-inspector", "officeparser", "stripe"],
  experimental: {
    outputFileTracingIncludes: {
      "/api/tools/parse": ["./node_modules/@firecrawl/pdf-inspector/**/*"],
    },
  },
  env: {
    WEBCRAWL_ENGINE_VERSION,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.webcrawl.app" }],
        destination: "https://webcrawl.app/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex" }];
    const discoveryLinks = [
      '</.well-known/api-catalog>; rel="api-catalog"',
      '</openapi.yml>; rel="service-desc"; type="application/yaml"',
      '</docs>; rel="service-doc"; type="text/html"',
      '</llms.txt>; rel="describedby"; type="text/plain"',
    ].join(", ");
    return [
      { source: "/", headers: [{ key: "Link", value: discoveryLinks }] },
      { source: "/app", headers: noindex },
      { source: "/app/:path*", headers: noindex },
      { source: "/login", headers: noindex },
      { source: "/signup", headers: noindex },
      { source: "/oauth/:path*", headers: noindex },
    ];
  },
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias || {}),
      ".js": [".ts", ".tsx", ".js"],
    };
    // Published @webcrawl/* packages declare `"development": "./src/index.ts"`
    // in `exports["."]`, but npm tarballs only ship `dist/`. Alias the root
    // imports to `dist/index.js` so `next dev` resolves them cleanly.
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      "@webcrawl/client$": path.join(__dirname, "node_modules/@webcrawl/client/dist/index.js"),
      "@webcrawl/mcp$": path.join(__dirname, "node_modules/@webcrawl/mcp/dist/index.js"),
      webcrawl$: path.join(__dirname, "node_modules/webcrawl/dist/index.js"),
    };
    return config;
  },
};

export default withWorkflow(nextConfig);
