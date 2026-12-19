import { siteConfig } from "@/config/site";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-16 text-foreground">
      <div className="w-full max-w-xl rounded-lg border border-border p-8 text-center shadow-xs">
        <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
          Phase 1 · Project Initialization
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">
          {siteConfig.name}
        </h1>
        <p className="mt-2 text-base text-muted-foreground">
          {siteConfig.tagline}
        </p>
        <div className="mt-6 border-t border-border pt-6 text-sm text-muted-foreground">
          Application foundation is running. Marketplace, database,
          authentication, and AI pipelines will be implemented in subsequent
          phases.
        </div>
      </div>
    </main>
  );
}
