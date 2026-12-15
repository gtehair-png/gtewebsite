import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [
      ["/price-list", "/appointments"],
      ["/booking-policies", "/policies/booking"],
      ["/contact", "/policies/contact"],
      ["/delivery-returns", "/policies/delivery"],
      ["/privacy", "/policies/privacy"],
      ["/terms", "/policies/terms"],
      ["/appointments/book", "/appointments"],
      ["/checkout", "/?bag=1"],
      ["/checkout/success", "/confirmation"],
      ["/newsletter/verify", "/api/newsletter/verify"],
      ["/newsletter/unsubscribe", "/api/newsletter/unsubscribe"],
    ].map(([source, destination]) => ({
      source,
      destination,
      permanent: false,
    }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
export default config;
