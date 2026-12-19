import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface DashboardCardProps {
  title: string;
  subtitle: string;
  href: string;
  icon: LucideIcon;
  /** Background class, such as bg-tab-quiz. */
  color: string;
  className?: string;
}

/** A big coloured tile that opens a section. */
export function DashboardCard({ title, subtitle, href, icon: Icon, color, className }: DashboardCardProps) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex min-h-40 flex-col justify-between rounded-3xl p-5 text-ink transition-transform duration-200 hover:-translate-y-1 hover:-rotate-1",
        color,
        className
      )}
    >
      <div className="flex items-start justify-between">
        <Icon className="h-9 w-9" strokeWidth={2.2} />
        <ArrowRight
          className="h-6 w-6 transition-transform duration-200 group-hover:translate-x-1"
          strokeWidth={2.4}
        />
      </div>
      <div>
        <p className="font-display text-2xl font-extrabold leading-tight">{title}</p>
        <p className="mt-0.5">{subtitle}</p>
      </div>
    </Link>
  );
}
