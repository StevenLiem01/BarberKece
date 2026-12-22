import type { NextConfig } from "next";

const allowedDevOrigin = process.env.ALLOWED_DEV_ORIGIN?.trim();

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "reckless-deck-spotting.ngrok-free.dev",
    ...(allowedDevOrigin ? [allowedDevOrigin] : []),
  ],
};

export default nextConfig;
