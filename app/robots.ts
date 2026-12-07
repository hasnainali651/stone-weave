import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard",
        "/settings",
        "/analytics",
        "/project/",
        "/preview/",
        "/api/",
      ],
    },
    sitemap: "https://stoneweave.com/sitemap.xml",
  };
}
