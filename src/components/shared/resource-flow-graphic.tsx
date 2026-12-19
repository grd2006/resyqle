/**
 * Original lightweight geometric SVG illustrating circular B2B material flow:
 * Waste Producers -> Intelligence & Deterministic Filtering -> Resource Buyers.
 * Contains zero fabricated statistics, no real company names, and no recycling clichés.
 */
export function ResourceFlowGraphic({
  variant = "light",
}: {
  variant?: "light" | "dark";
}) {
  const isDark = variant === "dark";

  return (
    <div
      className={
        isDark
          ? "rounded-2xl border border-forest-secondary bg-[#18382E] p-5"
          : "rounded-2xl border border-border bg-surface p-6 shadow-sm"
      }
    >
      <div className="mb-4 flex items-center justify-between text-xs">
        <span
          className={
            isDark
              ? "font-medium uppercase tracking-[0.12em] text-on-dark-muted"
              : "font-medium uppercase tracking-[0.12em] text-muted-foreground"
          }
        >
          Conceptual Resource Flow
        </span>
        <span
          className={
            isDark
              ? "rounded-md bg-forest-secondary px-2 py-0.5 text-[0.6875rem] font-medium text-brand-soft"
              : "rounded-md bg-surface-soft px-2 py-0.5 text-[0.6875rem] font-medium text-forest"
          }
        >
          Illustrative Diagram
        </span>
      </div>

      <svg
        viewBox="0 0 460 270"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Conceptual flow showing industrial waste producers connected through deterministic checks and advisory intelligence to resource buyers"
        className="w-full h-auto"
      >
        {/* Subtle structural grid lines */}
        <path
          d="M0 68H460M0 136H460M0 204H460"
          stroke={isDark ? "#244238" : "#EEF2EC"}
          strokeWidth="1"
        />

        {/* Flow connectors: Producers -> Core */}
        <path
          d="M142 54 C180 54, 174 135, 200 135"
          stroke={isDark ? "#A7C5B4" : "#8FA999"}
          strokeWidth="1.6"
          strokeDasharray="4 4"
        />
        <path
          d="M142 135 H200"
          stroke={isDark ? "#C8E8B5" : "#287D55"}
          strokeWidth="2"
        />
        <path
          d="M142 216 C180 216, 174 135, 200 135"
          stroke={isDark ? "#A7C5B4" : "#8FA999"}
          strokeWidth="1.6"
          strokeDasharray="4 4"
        />

        {/* Flow connectors: Core -> Buyers */}
        <path
          d="M260 135 C286 135, 280 78, 318 78"
          stroke={isDark ? "#C8E8B5" : "#287D55"}
          strokeWidth="2"
        />
        <path
          d="M260 135 C286 135, 280 192, 318 192"
          stroke={isDark ? "#A7C5B4" : "#8FA999"}
          strokeWidth="1.6"
          strokeDasharray="4 4"
        />

        {/* Return feedback arc (Reverse demand) */}
        <path
          d="M388 218 C388 256, 72 256, 72 242"
          stroke={isDark ? "#386153" : "#C5D3C8"}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="230" cy="250" r="3" fill={isDark ? "#C8E8B5" : "#287D55"} />

        {/* Left nodes: Producer streams */}
        {[
          { y: 28, title: "Wood By-products", sub: "Timber & furniture" },
          { y: 109, title: "Textile Offcuts", sub: "Apparel & weaving" },
          { y: 190, title: "Metal Scrap", sub: "Sheet fabrication" },
        ].map((node) => (
          <g key={node.title}>
            <rect
              x="12"
              y={node.y}
              width="130"
              height="52"
              rx="10"
              fill={isDark ? "#122C24" : "#F7F8F4"}
              stroke={isDark ? "#2E5446" : "#DCE5DE"}
              strokeWidth="1.2"
            />
            <rect
              x="22"
              y={node.y + 15}
              width="4"
              height="22"
              rx="2"
              fill={isDark ? "#C8E8B5" : "#287D55"}
            />
            <text
              x="34"
              y={node.y + 23}
              fill={isDark ? "#F7F8F4" : "#18251F"}
              fontSize="11"
              fontWeight="600"
              fontFamily="var(--font-inter), system-ui, sans-serif"
            >
              {node.title}
            </text>
            <text
              x="34"
              y={node.y + 39}
              fill={isDark ? "#A7C5B4" : "#57675E"}
              fontSize="9.5"
              fontFamily="var(--font-inter), system-ui, sans-serif"
            >
              {node.sub}
            </text>
          </g>
        ))}

        {/* Center node: Resyqle Engine */}
        <g>
          <rect
            x="200"
            y="88"
            width="60"
            height="94"
            rx="12"
            fill={isDark ? "#287D55" : "#122C24"}
          />
          <circle
            cx="230"
            cy="122"
            r="14"
            stroke="#C8E8B5"
            strokeWidth="2"
            fill="none"
          />
          <circle cx="230" cy="122" r="4" fill="#C8E8B5" />
          <text
            x="230"
            y="156"
            textAnchor="middle"
            fill="#F7F8F4"
            fontSize="9.5"
            fontWeight="700"
            letterSpacing="0.06em"
            fontFamily="var(--font-manrope), system-ui, sans-serif"
          >
            RESYQLE
          </text>
          <text
            x="230"
            y="169"
            textAnchor="middle"
            fill="#C8E8B5"
            fontSize="7.5"
            fontFamily="var(--font-inter), system-ui, sans-serif"
          >
            MATCH CORE
          </text>
        </g>

        {/* Right nodes: Buyer applications */}
        {[
          { y: 52, title: "Alternative Input", sub: "MOQ & unit checked" },
          { y: 166, title: "Reverse Demand", sub: "Verified buyer specs" },
        ].map((node) => (
          <g key={node.title}>
            <rect
              x="318"
              y={node.y}
              width="130"
              height="52"
              rx="10"
              fill={isDark ? "#122C24" : "#E5EFE7"}
              stroke={isDark ? "#3B6B59" : "#C5D3C8"}
              strokeWidth="1.2"
            />
            <circle
              cx="333"
              cy={node.y + 26}
              r="5"
              fill={isDark ? "#C8E8B5" : "#287D55"}
            />
            <text
              x="345"
              y={node.y + 23}
              fill={isDark ? "#F7F8F4" : "#122C24"}
              fontSize="11"
              fontWeight="600"
              fontFamily="var(--font-inter), system-ui, sans-serif"
            >
              {node.title}
            </text>
            <text
              x="345"
              y={node.y + 39}
              fill={isDark ? "#A7C5B4" : "#43554B"}
              fontSize="9.5"
              fontFamily="var(--font-inter), system-ui, sans-serif"
            >
              {node.sub}
            </text>
          </g>
        ))}

        {/* Small bottom caption */}
        <text
          x="230"
          y="265"
          textAnchor="middle"
          fill={isDark ? "#A7C5B4" : "#57675E"}
          fontSize="8.5"
          fontFamily="var(--font-inter), system-ui, sans-serif"
        >
          Two-way discovery connecting supply listings and buyer requirements
        </text>
      </svg>
    </div>
  );
}
