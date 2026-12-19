"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/shared/brand-mark";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-16 text-center">
      <BrandMark className="mb-8" />
      <div className="flex size-12 items-center justify-center rounded-xl border border-[#F4C7C3] bg-[#FEF3F2] text-error">
        <AlertTriangle className="size-6" />
      </div>
      <h1 className="mt-5 font-heading text-2xl font-bold text-forest">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-md text-sm text-ink-secondary">
        An unexpected error occurred while loading this page. Your saved data is
        safe.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button onClick={reset}>
          <RotateCcw />
          Try again
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/" />}
        >
          Return home
        </Button>
      </div>
    </div>
  );
}
