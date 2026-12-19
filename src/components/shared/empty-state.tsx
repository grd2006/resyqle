import * as React from "react";
import { cn } from "cn";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface-secondary/50 px-6 py-10 text-center",
        className
      )}
    >
      <div className="flex size-11 items-center justify-center rounded-xl border border-border bg-surface text-primary shadow-xs">
        {icon}
      </div>
      <h3 className="mt-4 font-heading text-sm font-semibold text-foreground">
        {title}
      </h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
