import type { Metadata, Viewport } from "next";
import { Figtree, Gabarito } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { Toaster } from "react-hot-toast";
import { Providers } from "@/components/Providers";
import "./globals.css";

const body = Figtree({ subsets: ["latin"], variable: "--font-body" });
const display = Gabarito({ subsets: ["latin"], variable: "--font-display" });

export const metadata: Metadata = {
  title: {
    default: "IntelliDocs: study with your own documents",
    template: "%s | IntelliDocs",
  },
  description:
    "Upload your notes and papers, ask questions, check every answer against the page, and quiz yourself.",
  keywords: ["study", "documents", "notes", "quiz", "flashcards", "summary"],
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#15172c" },
    { media: "(prefers-color-scheme: light)", color: "#ffc929" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className={`${body.variable} ${display.variable}`}>
      <body className="font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <Providers>
            {children}
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4000,
                style: {
                  background: "hsl(var(--foreground))",
                  color: "hsl(var(--background))",
                  borderRadius: "0.8rem",
                },
              }}
            />
          </Providers>
        </ThemeProvider>
      </body>
    </html>
  );
}
