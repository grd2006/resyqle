"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Store,
  Package,
  ClipboardList,
  Sparkles,
  GitCompareArrows,
  Scale,
  Calculator,
  ArrowLeftRight,
  BarChart3,
  User,
  Building2,
  LogOut,
  Menu,
  ChevronDown,
  Waypoints,
} from "lucide-react";
import { cn } from "cn";
import { BrandMark } from "@/components/shared/brand-mark";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logoutAction } from "@/features/auth/actions";
import { formatCapabilityLabel } from "@/lib/validation/business";

export interface ShellContext {
  userId: string;
  userName: string;
  userEmail: string;
  businessName: string;
  industry: string;
  isProducer: boolean;
  isBuyer: boolean;
  memberRole: "owner" | "admin" | "member";
  isPublished: boolean;
}

interface NavItem {
  label: string;
  href?: string;
  icon: React.ComponentType<{ className?: string }>;
  enabled: boolean;
  show?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

function getPageTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Overview";
  if (pathname.startsWith("/marketplace/listings")) return "Listing Details";
  if (pathname.startsWith("/marketplace/requirements")) return "Requirement Details";
  if (pathname.startsWith("/marketplace")) return "Marketplace";
  if (pathname === "/listings/new") return "New Listing";
  if (pathname.startsWith("/listings")) return "My Listings";
  if (pathname === "/requirements/new") return "New Requirement";
  if (pathname.startsWith("/requirements")) return "My Requirements";
  if (pathname.startsWith("/intelligence/discovery")) return "AI Discovery";
  if (pathname.startsWith("/intelligence/alternatives"))
    return "Material Alternatives";
  if (pathname.startsWith("/intelligence/matches")) return "Smart Matches";
  if (pathname.startsWith("/procurement/calculator"))
    return "Cost Calculator";
  if (pathname.startsWith("/procurement/comparison"))
    return "Material Comparison";
  if (pathname === "/exchanges/new") return "Request Exchange";
  if (pathname.startsWith("/exchanges")) return "Exchanges";
  if (pathname.startsWith("/impact")) return "Impact";
  if (pathname.startsWith("/profile")) return "Personal Profile";
  if (pathname.startsWith("/settings/business")) return "Business Profile";
  return "Workspace";
}

function buildSections(isProducer: boolean, isBuyer: boolean): NavSection[] {
  return [
    {
      title: "Workspace",
      items: [
        {
          label: "Overview",
          href: "/dashboard",
          icon: LayoutDashboard,
          enabled: true,
        },
        {
          label: "Marketplace",
          href: "/marketplace",
          icon: Store,
          enabled: true,
        },
        {
          label: "My Listings",
          href: "/listings",
          icon: Package,
          enabled: true,
          show: isProducer,
        },
        {
          label: "My Requirements",
          href: "/requirements",
          icon: ClipboardList,
          enabled: true,
          show: isBuyer,
        },
      ],
    },
    {
      title: "Intelligence",
      items: [
        {
          label: "AI Discovery",
          href: "/intelligence/discovery",
          icon: Sparkles,
          enabled: true,
        },
        {
          label: "Material Alternatives",
          href: "/intelligence/alternatives",
          icon: Waypoints,
          enabled: true,
          show: isBuyer,
        },
        {
          label: "Smart Matches",
          href: "/intelligence/matches",
          icon: GitCompareArrows,
          enabled: true,
        },
      ],
    },
    ...(isBuyer
      ? [
          {
            title: "Procurement",
            items: [
              {
                label: "Cost Calculator",
                href: "/procurement/calculator",
                icon: Calculator,
                enabled: true,
              },
              {
                label: "Material Comparison",
                href: "/procurement/comparison",
                icon: Scale,
                enabled: true,
              },
            ],
          },
        ]
      : []),
    {
      title: "Operations",
      items: [
        {
          label: "Exchanges",
          href: "/exchanges",
          icon: ArrowLeftRight,
          enabled: true,
        },
        {
          label: "Impact",
          href: "/impact",
          icon: BarChart3,
          enabled: true,
        },
      ],
    },
    {
      title: "Settings",
      items: [
        {
          label: "Personal Profile",
          href: "/profile",
          icon: User,
          enabled: true,
        },
        {
          label: "Business Profile",
          href: "/settings/business",
          icon: Building2,
          enabled: true,
        },
      ],
    },
  ];
}

function SidebarContent({
  ctx,
  pathname,
  onNavigate,
}: {
  ctx: ShellContext;
  pathname: string;
  onNavigate?: () => void;
}) {
  const sections = buildSections(ctx.isProducer, ctx.isBuyer);
  const roleLabel = formatCapabilityLabel(ctx.isProducer, ctx.isBuyer);

  return (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center border-b border-sidebar-border px-5">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <BrandMark tone="dark" />
        </Link>
      </div>

      {/* Business context pill */}
      <div className="border-b border-sidebar-border px-4 py-3.5">
        <div className="flex items-center gap-2.5 rounded-lg bg-[#1A392E] px-3 py-2.5 border border-sidebar-border">
          <Avatar name={ctx.businessName} tone="forest" size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-sidebar-foreground">
              {ctx.businessName}
            </p>
            <p className="truncate text-[0.6875rem] text-sidebar-muted">
              {roleLabel} ·{" "}
              <span className="capitalize">{ctx.memberRole}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav
        aria-label="Workspace navigation"
        className="scrollbar-forest flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        {sections.map((section) => {
          const visibleItems = section.items.filter(
            (item) => item.show !== false
          );
          if (visibleItems.length === 0) return null;

          return (
            <div key={section.title}>
              <p className="mb-1.5 px-2.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-sidebar-muted/75">
                {section.title}
              </p>
              <ul className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.enabled &&
                    item.href &&
                    (pathname === item.href ||
                      pathname.startsWith(`${item.href}/`));

                  if (!item.enabled || !item.href) {
                    return (
                      <li key={item.label}>
                        <span
                          aria-disabled="true"
                          className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[0.8125rem] text-sidebar-muted/55 select-none"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="size-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span className="rounded bg-forest-secondary/80 px-1.5 py-0.5 text-[0.625rem] font-medium text-sidebar-muted/80">
                            Soon
                          </span>
                        </span>
                      </li>
                    );
                  }

                  return (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                          active
                            ? "bg-sidebar-accent text-sidebar-foreground"
                            : "text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                        )}
                      >
                        {active ? (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-brand-soft"
                          />
                        ) : null}
                        <Icon
                          className={cn(
                            "size-4 shrink-0",
                            active ? "text-brand-soft" : "text-sidebar-muted"
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Account footer & logout */}
      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
          <Avatar name={ctx.userName} tone="forest" size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-sidebar-foreground">
              {ctx.userName}
            </p>
            <p className="truncate text-[0.6875rem] text-sidebar-muted">
              {ctx.userEmail}
            </p>
          </div>
        </div>
        <form action={logoutAction} className="mt-1">
          <button
            type="submit"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <LogOut className="size-3.5" />
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

export function AppShell({
  ctx,
  children,
}: {
  ctx: ShellContext;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const pageTitle = getPageTitle(pathname);
  const roleLabel = formatCapabilityLabel(ctx.isProducer, ctx.isBuyer);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Forest-Green Sidebar */}
      <aside className="scrollbar-forest hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
        <SidebarContent ctx={ctx} pathname={pathname} />
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Light Header */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                aria-label="Open navigation menu"
                className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-secondary lg:hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Menu className="size-4" />
              </SheetTrigger>
              <SheetContent side="left" title="Resyqle Navigation">
                <SidebarContent
                  ctx={ctx}
                  pathname={pathname}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>

            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-heading text-base font-semibold text-forest truncate">
                {pageTitle}
              </span>
              <span className="hidden h-4 w-px bg-border sm:inline-block" />
              <span className="hidden truncate text-xs text-muted-foreground sm:inline-block">
                {ctx.businessName}
              </span>
              <Badge variant="soft" className="hidden md:inline-flex">
                {roleLabel}
              </Badge>
            </div>
          </div>

          {/* Account Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-2 py-1.5 text-left transition-colors hover:bg-surface-secondary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Avatar name={ctx.userName} size="sm" />
              <span className="hidden max-w-32 truncate text-xs font-medium text-foreground sm:inline-block">
                {ctx.userName}
              </span>
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>
                <p className="font-medium text-foreground truncate">
                  {ctx.userName}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {ctx.userEmail}
                </p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem render={<Link href="/profile" />}>
                <User className="size-4 text-muted-foreground" />
                Personal Profile
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/settings/business" />}>
                <Building2 className="size-4 text-muted-foreground" />
                Business Profile
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <form action={logoutAction} className="w-full">
                <button
                  type="submit"
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-destructive transition-colors hover:bg-[#FEF3F2]"
                >
                  <LogOut className="size-4" />
                  Sign out
                </button>
              </form>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {/* Main Content Canvas */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
