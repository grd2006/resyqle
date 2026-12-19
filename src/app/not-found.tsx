import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-16 text-center">
      <BrandMark className="mb-8" />
      <div className="flex size-12 items-center justify-center rounded-xl border border-border bg-surface-soft text-primary">
        <Compass className="size-6" />
      </div>
      <h1 className="mt-5 font-heading text-3xl font-bold text-forest">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-ink-secondary">
        The page you requested does not exist or may not be available in the
        current release.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button nativeButton={false} render={<Link href="/" />}>
          <ArrowLeft />
          Back to home
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/dashboard" />}
        >
          Go to dashboard
        </Button>
      </div>
    </div>
  );
}
