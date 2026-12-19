import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        soft: "border-border bg-surface-soft text-forest",
        neutral: "border-border bg-surface-secondary text-ink-secondary",
        outline: "border-border-strong bg-transparent text-ink-secondary",
        success: "border-[#B7DEC7] bg-[#ECF8F1] text-[#18643B]",
        warning: "border-[#F0D399] bg-[#FEF8E8] text-[#8A5306]",
        error: "border-[#F4C7C3] bg-[#FEF3F2] text-[#B42318]",
        info: "border-[#C7DBFD] bg-[#EFF6FF] text-[#1D4ED8]",
        dark: "border-forest-secondary bg-forest-secondary text-on-dark",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
