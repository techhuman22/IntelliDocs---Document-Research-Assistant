import {
  BookOpen,
  FileText,
  GraduationCap,
  History,
  Home,
  Layers,
  MessageSquare,
  User,
  type LucideIcon,
} from "lucide-react";

/**
 * The tabs of the binder. Each id has its own colour in globals.css
 * (--c-<id>), which fills the page background while that tab is open.
 */
export const SECTIONS: { id: string; label: string; href: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Home", href: "/dashboard", icon: Home },
  { id: "documents", label: "Documents", href: "/documents", icon: FileText },
  { id: "chat", label: "Chat", href: "/chat", icon: MessageSquare },
  { id: "summary", label: "Summary", href: "/summary", icon: BookOpen },
  { id: "quiz", label: "Quiz", href: "/quiz", icon: GraduationCap },
  { id: "flashcards", label: "Flashcards", href: "/flashcards", icon: Layers },
  { id: "history", label: "History", href: "/history", icon: History },
  { id: "profile", label: "Profile", href: "/profile", icon: User },
];

export function sectionFor(pathname: string): string {
  return SECTIONS.find((s) => pathname.startsWith(s.href))?.id ?? "chat";
}
