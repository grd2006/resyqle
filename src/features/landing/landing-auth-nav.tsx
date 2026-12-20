"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

/**
 * Lightweight client-only auth indicator for the public landing header.
 * Keeps `/` statically prerenderable under `cacheComponents: true` while
 * giving signed-in visitors an obvious link straight to `/dashboard`.
 */
export function LandingAuthNav() {
  const [isAuthenticated, setIsAuthenticated] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    try {
      const supabase = createClient();
      void supabase.auth
        .getUser()
        .then(({ data }) => {
          if (active && data.user) {
            setIsAuthenticated(true);
          }
        })
        .catch(() => {
          // Keep default unauthenticated actions if check fails.
        });
    } catch {
      // Keep default unauthenticated actions if public env is missing in tests.
    }
    return () => {
      active = false;
    };
  }, []);

  if (isAuthenticated) {
    return (
      <div className="flex items-center gap-2.5">
        <Button
          size="sm"
          nativeButton={false}
          render={<Link href="/dashboard" />}
        >
          Open Dashboard
          <ArrowRight />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      <Button
        variant="ghost"
        size="sm"
        nativeButton={false}
        render={<Link href="/login" />}
      >
        Sign In
      </Button>
      <Button
        size="sm"
        nativeButton={false}
        render={<Link href="/register" />}
      >
        Get Started
      </Button>
    </div>
  );
}
