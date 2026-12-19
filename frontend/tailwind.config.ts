import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

const config: Config = {
  // Enable class-based dark mode so next-themes toggle works instantly
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts}",
  ],
  theme: {
    extend: {
      colors: {
        // Design token aliases — change these to retheme the entire app
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        flood: "hsl(var(--flood))",
        ink: "hsl(231 31% 13% / <alpha-value>)",
        paper: "hsl(45 60% 99% / <alpha-value>)",
        // The colour of each section's tab
        tab: {
          dashboard: "hsl(var(--c-dashboard) / <alpha-value>)",
          documents: "hsl(var(--c-documents) / <alpha-value>)",
          chat: "hsl(var(--c-chat) / <alpha-value>)",
          summary: "hsl(var(--c-summary) / <alpha-value>)",
          quiz: "hsl(var(--c-quiz) / <alpha-value>)",
          flashcards: "hsl(var(--c-flashcards) / <alpha-value>)",
          history: "hsl(var(--c-history) / <alpha-value>)",
          profile: "hsl(var(--c-profile) / <alpha-value>)",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar))",
          foreground: "hsl(var(--sidebar-foreground))",
          border: "hsl(var(--sidebar-border))",
        },
      },
      fontFamily: {
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      animation: {
        "fade-in": "fadeIn 0.2s ease-in-out",
        "slide-in": "slideIn 0.25s ease-out",
        pop: "pop 0.3s ease-out",
        shake: "shake 0.3s ease-in-out",
        "pulse-dot": "pulseDot 1.5s ease-in-out infinite",
        "spin-slow": "spin 3s linear infinite",
      },
      keyframes: {
        fadeIn: {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        slideIn: {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        pop: {
          "0%": { transform: "scale(0.96)" },
          "60%": { transform: "scale(1.025)" },
          "100%": { transform: "scale(1)" },
        },
        shake: {
          "0%, 100%": { transform: "translateX(0)" },
          "25%": { transform: "translateX(-5px)" },
          "75%": { transform: "translateX(5px)" },
        },
        pulseDot: {
          "0%, 100%": { opacity: "0.3", transform: "scale(0.8)" },
          "50%": { opacity: "1", transform: "scale(1.2)" },
        },
      },
      typography: {
        DEFAULT: {
          css: {
            maxWidth: "none",
            lineHeight: "1.65",
            "--tw-prose-body": "hsl(var(--foreground))",
            "--tw-prose-headings": "hsl(var(--foreground))",
            "--tw-prose-lead": "hsl(var(--foreground))",
            "--tw-prose-bold": "hsl(var(--foreground))",
            "--tw-prose-links": "hsl(var(--primary))",
            "--tw-prose-counters": "hsl(var(--primary))",
            "--tw-prose-bullets": "hsl(var(--primary))",
            "--tw-prose-quotes": "hsl(var(--foreground))",
            "--tw-prose-quote-borders": "hsl(var(--input))",
            "--tw-prose-hr": "hsl(var(--border))",
            "--tw-prose-code": "hsl(var(--foreground))",
            "--tw-prose-pre-code": "hsl(var(--foreground))",
            "--tw-prose-pre-bg": "hsl(var(--muted))",
            "--tw-prose-th-borders": "hsl(var(--input))",
            "--tw-prose-td-borders": "hsl(var(--border))",
            "> :first-child": { marginTop: "0" },
            "> :last-child": { marginBottom: "0" },
            "h1, h2, h3, h4": { marginTop: "1.2em", marginBottom: "0.4em", fontWeight: "700" },
            h1: { fontSize: "1.4em" },
            h2: { fontSize: "1.3em" },
            h3: { fontSize: "1.12em" },
            "p, ul, ol": { marginTop: "0.7em", marginBottom: "0.7em" },
            hr: { marginTop: "1.2em", marginBottom: "1.2em" },
            "code::before, code::after": { content: "none" },
            ":not(pre) > code": {
              backgroundColor: "hsl(var(--muted))",
              borderRadius: "5px",
              padding: "2px 6px",
              fontWeight: "500",
            },
          },
        },
      },
    },
  },
  plugins: [typography],
};

export default config;
