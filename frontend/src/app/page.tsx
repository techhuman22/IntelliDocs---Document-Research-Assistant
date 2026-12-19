import Link from "next/link";
import { BookOpen, GraduationCap, Layers, MessageSquare } from "lucide-react";
import { Backdrop } from "@/components/layout/Backdrop";
import { Logo } from "@/components/layout/Logo";
import { Navbar } from "@/components/layout/Navbar";
import { SampleQuestion } from "@/components/landing/SampleQuestion";
import { cn } from "@/lib/utils";

const features = [
  {
    icon: MessageSquare,
    title: "Ask, then check",
    description:
      "Every answer is numbered back to the passage it came from. Click a number and read the page for yourself.",
    color: "bg-tab-documents",
    wide: true,
  },
  {
    icon: GraduationCap,
    title: "Quizzes",
    description: "Questions written from your own files, marked as you answer.",
    color: "bg-tab-quiz",
  },
  {
    icon: Layers,
    title: "Flashcards",
    description: "A deck from any chapter, with a pile for the ones you keep missing.",
    color: "bg-tab-flashcards",
  },
  {
    icon: BookOpen,
    title: "Summaries",
    description:
      "The short version, the long version and the key topics, so you know what to read properly.",
    color: "bg-tab-summary",
    wide: true,
  },
];

export default function LandingPage() {
  return (
    <div data-section="chat" className="shell">
      <Navbar />

      <section className="relative isolate overflow-hidden">
        <Backdrop section="chat" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-24 pt-32 sm:px-8 lg:min-h-dvh lg:grid-cols-[1.15fr_1fr]">
          <div>
            <h1 className="text-[clamp(3.2rem,8.5vw,6.5rem)] font-extrabold leading-[0.88]">
              Your notes can talk back
            </h1>
            <p className="mt-6 max-w-md text-xl leading-relaxed">
              Upload your lecture notes, papers and textbooks. Ask them questions, see the exact
              passage behind each answer, then quiz yourself.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link href="/register" className="btn btn-ink !rounded-2xl !px-7 !py-4 !text-lg">
                Make a free account
              </Link>
              <Link
                href="/login"
                className="font-display text-lg font-semibold underline decoration-2 underline-offset-4 hover:no-underline"
              >
                Sign in
              </Link>
            </div>
          </div>
          <SampleQuestion />
        </div>
      </section>

      <section id="features" className="bg-background py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <h2 className="max-w-2xl text-[clamp(2rem,5vw,3.5rem)] font-extrabold leading-[0.95]">
            Four ways through the same pile of reading
          </h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {features.map((f) => (
              <div
                key={f.title}
                className={cn(
                  "flex min-h-64 flex-col justify-between rounded-3xl p-7 text-ink",
                  f.color,
                  f.wide && "md:col-span-2"
                )}
              >
                <f.icon className="h-12 w-12" strokeWidth={2} />
                <div>
                  <h3 className="text-3xl font-extrabold">{f.title}</h3>
                  <p className="mt-2 max-w-md text-lg leading-snug">{f.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-sidebar py-8 text-sidebar-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 sm:px-8">
          <span className="flex items-center gap-2.5 font-display text-lg font-bold">
            <Logo className="h-8 w-8" /> IntelliDocs
          </span>
          <p className="text-sm">Works with PDF, DOCX and TXT files.</p>
        </div>
      </footer>
    </div>
  );
}
