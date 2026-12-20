import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export const alt = `${siteConfig.name} — ${siteConfig.tagline}`;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#122C24",
          padding: "72px 80px",
          color: "#F7F8F4",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "14px",
              backgroundColor: "#244238",
              border: "1.5px solid #3B6454",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="34" height="34" viewBox="0 0 32 32" fill="none">
              <path
                d="M9 12.5C9 10.567 10.567 9 12.5 9H19.5C21.433 9 23 10.567 23 12.5V13.5"
                stroke="#C8E8B5"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M23 19.5C23 21.433 21.433 23 19.5 23H12.5C10.567 23 9 21.433 9 19.5V18.5"
                stroke="#F7F8F4"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M20.5 11.5L23 14L25.5 11.5"
                stroke="#C8E8B5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M6.5 20.5L9 18L11.5 20.5"
                stroke="#F7F8F4"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="16" cy="16" r="2.4" fill="#C8E8B5" />
            </svg>
          </div>
          <span
            style={{
              fontSize: "34px",
              fontWeight: 700,
              letterSpacing: "-0.025em",
            }}
          >
            {siteConfig.name}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "24px", maxWidth: "960px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#F7F8F4",
            }}
          >
            Waste isn&apos;t the end of a resource. It&apos;s the beginning of another opportunity.
          </div>
          <div
            style={{
              fontSize: "24px",
              lineHeight: 1.45,
              color: "#C8E8B5",
              fontWeight: 500,
            }}
          >
            {siteConfig.tagline}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #2E5446",
            paddingTop: "24px",
            fontSize: "18px",
            color: "#B5C8BC",
          }}
        >
          <span>AI-Powered B2B Circular Resource Intelligence &amp; Exchange</span>
          <span>Two-Way Marketplace · Deterministic Costs · Atomic Exchanges</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
