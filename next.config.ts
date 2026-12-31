import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The invite pictures are drawn on the server from the app's own artwork.
  outputFileTracingIncludes: {
    "/join/[username]/**": ["./public/cards/*.webp", "./public/jerseys/*.webp", "./public/home/blue-hero.webp", "./src/assets/*.ttf"],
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
