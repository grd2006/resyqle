import * as React from "react";
import { cn } from "cn";

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "R";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function Avatar({
  name,
  tone = "soft",
  size = "default",
  className,
}: {
  name: string;
  tone?: "soft" | "forest";
  size?: "sm" | "default" | "lg";
  className?: string;
}) {
  return (
    <span
      data-slot="avatar"
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg font-heading font-semibold select-none",
        tone === "forest"
          ? "bg-forest-secondary text-brand-soft border border-sidebar-border"
          : "bg-surface-soft text-forest border border-border",
        size === "sm" && "size-7 text-xs",
        size === "default" && "size-9 text-xs",
        size === "lg" && "size-11 text-sm",
        className
      )}
    >
      {getInitials(name)}
    </span>
  );
}

export { Avatar };
