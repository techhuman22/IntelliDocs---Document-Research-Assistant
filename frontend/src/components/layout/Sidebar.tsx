"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { LogOut, Moon, PanelLeftClose, PanelLeftOpen, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import toast from "react-hot-toast";
import { Logo } from "./Logo";
import { SECTIONS, sectionFor } from "./sections";
import { useAuthContext } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

const tabColor = (id: string) => ({ "--tab": `var(--c-${id})` }) as CSSProperties;

function useAccountActions() {
  const { logout } = useAuthContext();
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();
  return {
    toggleTheme: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
    signOut: async () => {
      try {
        await logout();
        router.push("/login");
      } catch {
        toast.error("Logout failed");
      }
    },
  };
}

/** Index tabs down the side. The open one joins up with the page background. */
export function Sidebar() {
  const active = sectionFor(usePathname());
  const { user } = useAuthContext();
  const { toggleTheme, signOut } = useAccountActions();
  const [collapsed, setCollapsed] = useState(false);

  const footerButton = cn(
    "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground/75 transition-colors hover:bg-sidebar-border hover:text-sidebar-foreground",
    collapsed && "justify-center px-2"
  );

  return (
    <aside
      className={cn(
        "hidden h-full flex-shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-300 md:flex",
        collapsed ? "w-[4.5rem]" : "w-56"
      )}
    >
      <div
        className={cn(
          "flex items-center justify-between gap-2 px-4 pb-5 pt-5",
          collapsed && "flex-col px-2"
        )}
      >
        <Link href="/dashboard" className="flex items-center gap-2.5" aria-label="IntelliDocs home">
          <Logo />
          {!collapsed && (
            <span className="font-display text-xl font-extrabold">IntelliDocs</span>
          )}
        </Link>
        <button
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand menu" : "Collapse menu"}
          className="rounded-md p-1.5 text-sidebar-foreground/60 transition-colors hover:bg-sidebar-border hover:text-sidebar-foreground"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto pl-3">
        {SECTIONS.map((item) => {
          const isActive = item.id === active;
          return (
            <Link
              key={item.id}
              href={item.href}
              style={tabColor(item.id)}
              aria-current={isActive ? "page" : undefined}
              title={collapsed ? item.label : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-l-xl py-2.5 pl-2.5 pr-3 font-display text-[0.95rem] font-semibold transition-all duration-200",
                isActive
                  ? "bg-[hsl(var(--flood))] text-foreground"
                  : "mr-3 rounded-r-xl hover:translate-x-1",
                collapsed && "justify-center px-0"
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-[hsl(231_31%_13%)] transition-transform group-hover:-rotate-6",
                  isActive ? "bg-paper dark:bg-[hsl(var(--tab))]" : "bg-[hsl(var(--tab))]"
                )}
              >
                <item.icon className="h-[1.1rem] w-[1.1rem]" strokeWidth={2.4} />
              </span>
              {!collapsed && item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-3">
        {!collapsed && user && (
          <p className="truncate px-3 pb-2 text-sm text-sidebar-foreground/75" title={user.email}>
            {user.full_name ?? user.email}
          </p>
        )}
        <button
          onClick={toggleTheme}
          className={footerButton}
          title="Switch light or dark"
        >
          <Sun className="hidden h-5 w-5 flex-shrink-0 dark:block" />
          <Moon className="h-5 w-5 flex-shrink-0 dark:hidden" />
          {!collapsed && (
            <>
              <span className="hidden dark:inline">Light mode</span>
              <span className="dark:hidden">Dark mode</span>
            </>
          )}
        </button>
        <button onClick={signOut} className={footerButton} title="Sign out">
          <LogOut className="h-5 w-5 flex-shrink-0" />
          {!collapsed && "Sign out"}
        </button>
      </div>
    </aside>
  );
}

/** The same tabs along the bottom of a phone. They scroll sideways. */
export function MobileTabs() {
  const active = sectionFor(usePathname());
  const { toggleTheme, signOut } = useAccountActions();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    ref.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [active]);

  const button =
    "flex min-w-[4.4rem] flex-col items-center gap-1 px-1 pb-1.5 pt-2 text-[0.7rem] font-semibold text-sidebar-foreground/80";

  return (
    <nav ref={ref} className="flex flex-shrink-0 gap-1 overflow-x-auto bg-sidebar px-2 pb-2 md:hidden">
      {SECTIONS.map((item) => {
        const isActive = item.id === active;
        return (
          <Link
            key={item.id}
            href={item.href}
            style={tabColor(item.id)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-w-[4.4rem] flex-1 flex-col items-center gap-1 rounded-b-xl px-1 pb-1.5 pt-2 text-[0.7rem] font-semibold",
              isActive ? "bg-[hsl(var(--flood))] text-foreground" : "text-sidebar-foreground/80"
            )}
          >
            <item.icon
              className={cn("h-5 w-5", !isActive && "text-[hsl(var(--tab))]")}
              strokeWidth={2.4}
            />
            {item.label}
          </Link>
        );
      })}
      <button onClick={toggleTheme} className={button}>
        <Sun className="hidden h-5 w-5 dark:block" />
        <Moon className="h-5 w-5 dark:hidden" />
        Theme
      </button>
      <button onClick={signOut} className={button}>
        <LogOut className="h-5 w-5" />
        Sign out
      </button>
    </nav>
  );
}
