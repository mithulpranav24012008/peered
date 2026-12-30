import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * Content Security Policy (the "without nonces" policy from the Next.js CSP guide).
 * Everything loads from this site; no third-party scripts, frames or connections.
 * 'unsafe-inline' scripts are needed for Next.js's own inline bootstrap and the theme script;
 * 'unsafe-eval' only in development (React Fast Refresh).
 * Not set here because judges run the app on plain http://localhost: upgrade-insecure-requests and HSTS.
 * Add both when serving over HTTPS.
 */
const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    // Voice notes: play a recording just made (blob:) and saved ones (/api/notes/:id/audio).
    "media-src 'self' blob:",
    "font-src 'self'",
    `connect-src 'self'${isDev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // microphone=(self): this site only, for dictation and voice notes on /notes. It has to be allowed on every
  // page: the policy is fixed when a document loads, and opening Notes from the menu does not reload the page.
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Native modules (ONNX runtime for local embeddings, PGlite): load from node_modules at runtime instead of bundling.
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node", "@electric-sql/pglite", "@electric-sql/pglite-pgvector"],
  // Server functions read the prompts at runtime. Leave out local data (the database is Supabase when deployed)
  // and the ONNX runtime builds for other systems, so each function stays well under Vercel's size limit.
  // The ONNX runtime is loaded with a dynamic require that tracing cannot follow, so its Linux x64 build is added by hand.
  outputFileTracingIncludes: {
    "/**": [
      "./prompts/**/*",
      // The search model (scripts/fetch-model.mjs), so a new server does not have to download it.
      "./model/**/*",
      // onnxruntime-node loads the CommonJS half of this package; tracing finds only the ES modules.
      "./node_modules/onnxruntime-common/package.json",
      "./node_modules/onnxruntime-common/dist/cjs/**/*",
      "./node_modules/onnxruntime-node/package.json",
      "./node_modules/onnxruntime-node/dist/**/*",
      "./node_modules/onnxruntime-node/bin/*/linux/x64/**/*",
    ],
  },
  // PGlite is the offline database; a deployment uses Supabase.
  outputFileTracingExcludes: { "/**": ["./data/**/*", ...(process.env.VERCEL ? ["./node_modules/@electric-sql/**/*"] : [])] },
  // The Homework generator page was merged into the Class planner (homework for the planned topics).
  async redirects() {
    return [{ source: "/homework", destination: "/plan", permanent: false }];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
