"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Logo } from "./Logo";

export function Navbar() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <header className="absolute inset-x-0 top-0 z-10">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo />
          <span className="font-display text-xl font-extrabold">IntelliDocs</span>
        </Link>

        <div className="flex items-center gap-1 font-display font-semibold sm:gap-2">
          <button
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            className="rounded-lg p-2 transition-colors hover:bg-foreground/10"
            aria-label="Switch light or dark"
          >
            {/* CSS picks the icon, so the server and browser render the same thing */}
            <Sun className="hidden h-5 w-5 dark:block" />
            <Moon className="h-5 w-5 dark:hidden" />
          </button>
          <Link
            href="/login"
            className="rounded-lg px-3 py-2 transition-colors hover:bg-foreground/10"
          >
            Sign in
          </Link>
          <Link href="/register" className="btn btn-ink !hidden sm:!inline-flex">
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
