"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { SECTIONS } from "./sections";

/** A paper cut-out leaf with rounded lobes on both sides of a stem. */
function frond(lobes: number, reach: number, height: number): string {
  const stem = 9;
  const step = height / lobes;
  const at = (i: number) => {
    const base = height - i * step;
    return { r: reach * (1 - 0.1 * i), base, top: base - step };
  };
  let d = `M${-stem} ${height}`;
  for (let i = 0; i < lobes; i++) {
    const { r, base, top } = at(i);
    d += `C${-r} ${base - step * 0.1} ${-r * 1.1} ${top - step * 0.5} ${-stem} ${top + step * 0.15}`;
  }
  d += `C${-stem * 3} ${-step} ${stem * 3} ${-step} ${stem} ${step * 0.15}`;
  for (let i = lobes - 1; i >= 0; i--) {
    const { r, base, top } = at(i);
    d += `C${r * 1.1} ${top - step * 0.5} ${r} ${base - step * 0.1} ${stem} ${base}`;
  }
  return `${d}Z`;
}

function burst(points: number): string {
  const corners = Array.from({ length: points * 2 }, (_, i) => {
    const angle = (Math.PI * i) / points;
    const radius = i % 2 ? 72 : 98;
    return `${(radius * Math.cos(angle)).toFixed(1)} ${(radius * Math.sin(angle)).toFixed(1)}`;
  });
  return `M${corners.join("L")}Z`;
}

const LEAF = frond(6, 92, 280);
const SMALL_LEAF = frond(4, 80, 190);
const BURST = burst(13);

/** color: which of the other tabs' colours to use. depth: how far it moves with the pointer. */
const SHAPES: {
  viewBox: string;
  draw: React.ReactNode;
  color: number;
  depth: number;
  turn: number;
  style: CSSProperties;
  className?: string;
}[] = [
  {
    viewBox: "-110 -60 220 350",
    draw: <path d={LEAF} />,
    color: 0,
    depth: 26,
    turn: 24,
    style: { right: "-3vw", top: "-4vh", width: "clamp(150px, 21vw, 340px)" },
  },
  {
    viewBox: "0 0 200 100",
    draw: <path fillRule="evenodd" d="M0 100a100 100 0 0 1 200 0zM55 100a45 45 0 0 1 90 0z" />,
    color: 1,
    depth: -18,
    turn: 0,
    style: { right: "18vw", bottom: "-4vh", width: "clamp(160px, 24vw, 380px)" },
  },
  {
    viewBox: "-100 -100 200 200",
    draw: <path d={BURST} />,
    color: 2,
    depth: 34,
    turn: 8,
    style: { right: "-4vw", bottom: "16vh", width: "clamp(110px, 14vw, 220px)" },
  },
  {
    viewBox: "-95 -50 190 250",
    draw: <path d={SMALL_LEAF} />,
    color: 3,
    depth: -24,
    turn: -38,
    style: { left: "-3vw", bottom: "-5vh", width: "clamp(130px, 17vw, 270px)" },
  },
  {
    viewBox: "-12 -12 324 104",
    className: "max-sm:hidden", // it would sit behind the page title
    draw: (
      <path
        d="M10 40C40-8 70-8 90 40s50 48 70 0 50-48 70 0 45 48 70 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="24"
        strokeLinecap="round"
      />
    ),
    color: 4,
    depth: 16,
    turn: -8,
    style: { left: "60%", top: "3vh", width: "clamp(140px, 17vw, 280px)" },
  },
  {
    viewBox: "0 0 60 260",
    draw: <path d="M4 60h52v180a16 16 0 0 1-16 16H20a16 16 0 0 1-16-16zM4 50 30 2l26 48z" />,
    color: 5,
    depth: 40,
    turn: 52,
    style: { left: "40%", bottom: "3vh", width: "clamp(26px, 3.4vw, 54px)" },
  },
];

/** The page background: the tab's colour with paper cut-outs that follow the pointer. */
export function Backdrop({ section }: { section: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) {
      return;
    }
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        ref.current?.style.setProperty("--mx", String((e.clientX / innerWidth) * 2 - 1));
        ref.current?.style.setProperty("--my", String((e.clientY / innerHeight) * 2 - 1));
      });
    };
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, []);

  const colors = SECTIONS.map((s) => s.id).filter((id) => id !== section);

  return (
    <div ref={ref} aria-hidden className="backdrop">
      {SHAPES.map((shape, i) => (
        <svg
          key={i}
          viewBox={shape.viewBox}
          fill="currentColor"
          className={cn("cutout", shape.className)}
          style={
            {
              ...shape.style,
              "--cut": `var(--c-${colors[shape.color]})`,
              "--depth": `${shape.depth}px`,
              "--turn": `${shape.turn}deg`,
            } as CSSProperties
          }
        >
          {shape.draw}
        </svg>
      ))}
    </div>
  );
}
