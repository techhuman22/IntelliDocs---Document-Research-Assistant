"use client";

import { usePathname } from "next/navigation";
import { Backdrop } from "./Backdrop";
import { MobileTabs, Sidebar } from "./Sidebar";
import { sectionFor } from "./sections";

/** Frame for signed-in pages. It stays mounted, so the colour sweeps between tabs. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const section = sectionFor(usePathname());
  return (
    <div data-section={section} className="shell flex h-dvh flex-col overflow-hidden md:flex-row">
      <Backdrop section={section} />
      <Sidebar />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
      <MobileTabs />
    </div>
  );
}
