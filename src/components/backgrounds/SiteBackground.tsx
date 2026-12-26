"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import { useTheme } from "next-themes";
import { AuroraBlur } from "./AuroraBlur";
import { GrainMass } from "./GrainMass";

const emptySubscribe = () => () => {};

// 64px cells centred on the page, so grid lines land on the edges of the
// 896px (max-w-4xl) content column.
const GRID_MASK =
  "radial-gradient(ellipse 62% 58% at 50% 32%, black 0%, transparent 100%)";
const GRID_STYLE: CSSProperties = {
  backgroundImage:
    "linear-gradient(to right, var(--grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)",
  backgroundSize: "64px 64px",
  backgroundPosition: "calc(50% + 32px) 0",
  maskImage: GRID_MASK,
  WebkitMaskImage: GRID_MASK,
};

export function SiteBackground() {
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const activeTheme: "light" | "dark" =
    mounted && resolvedTheme === "light" ? "light" : "dark";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Every layer is transparent: the page's --background is the canvas. */}

      {/* Layer 1: barely-there architectural hairline grid */}
      <div
        className="absolute inset-0 [--grid-line:rgba(0,0,0,0.035)] dark:[--grid-line:rgba(255,255,255,0.03)]"
        style={GRID_STYLE}
      />

      {/* Layer 2: thin luminous arc in the upper-right corner */}
      <AuroraBlur theme={activeTheme} className="absolute inset-0" />

      {/* Layer 3: flowing silk strands with coupled-string physics */}
      <GrainMass theme={activeTheme} className="absolute inset-0" />
    </div>
  );
}
