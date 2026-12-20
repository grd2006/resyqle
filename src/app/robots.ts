import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard",
        "/marketplace",
        "/listings",
        "/requirements",
        "/intelligence",
        "/procurement",
        "/exchanges",
        "/impact",
        "/onboarding",
        "/profile",
        "/settings",
        "/auth",
        "/login",
        "/register",
        "/verify-email",
        "/forgot-password",
        "/reset-password",
      ],
    },
  };
}
