import { cn } from "cn";
import { siteConfig } from "@/config/site";

/**
 * Temporary centralized Resyqle brand mark & wordmark.
 * Uses an original geometric interconnected resource-flow emblem (not a
 * generic recycling icon or leaf cliché) so it can be replaced later from
 * a single source of truth.
 */
export function BrandMark({
  tone = "light",
  size = "default",
  showTagline = false,
  className,
}: {
  tone?: "light" | "dark";
  size?: "sm" | "default" | "lg";
  showTagline?: boolean;
  className?: string;
}) {
  const iconSize = size === "sm" ? 26 : size === "lg" ? 36 : 30;
  const textClass =
    size === "sm"
      ? "text-base"
      : size === "lg"
        ? "text-xl"
        : "text-[1.125rem]";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill={tone === "dark" ? "#244238" : "#122C24"}
        />
        <path
          d="M9 12.5C9 10.567 10.567 9 12.5 9H19.5C21.433 9 23 10.567 23 12.5V13.5"
          stroke={tone === "dark" ? "#C8E8B5" : "#C8E8B5"}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M23 19.5C23 21.433 21.433 23 19.5 23H12.5C10.567 23 9 21.433 9 19.5V18.5"
          stroke="#F7F8F4"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M20.5 11.5L23 14L25.5 11.5"
          stroke="#C8E8B5"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M6.5 20.5L9 18L11.5 20.5"
          stroke="#F7F8F4"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="16" r="2.25" fill="#C8E8B5" />
      </svg>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-heading font-bold tracking-[-0.025em]",
            textClass,
            tone === "dark" ? "text-on-dark" : "text-forest"
          )}
        >
          {siteConfig.name}
        </span>
        {showTagline ? (
          <span
            className={cn(
              "mt-1 text-[0.6875rem] font-normal tracking-normal",
              tone === "dark" ? "text-on-dark-muted" : "text-muted-foreground"
            )}
          >
            {siteConfig.tagline}
          </span>
        ) : null}
      </span>
    </span>
  );
}
