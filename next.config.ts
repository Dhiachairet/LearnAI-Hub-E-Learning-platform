import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      // Course thumbnails uploaded through Vercel Blob
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
  // The local-upload route writes into public/uploads in development only.
  // Keep those files out of its serverless bundle.
  outputFileTracingExcludes: {
    "/dashboard/instructor/api/upload": ["./public/uploads/**/*"],
  },
};

export default nextConfig;
