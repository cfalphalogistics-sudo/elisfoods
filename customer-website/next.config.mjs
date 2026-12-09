/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  // Export each page as <route>/index.html so plain nginx serves /menu, /track, etc.
  trailingSlash: true,
  distDir: "dist",
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
};

export default nextConfig;
