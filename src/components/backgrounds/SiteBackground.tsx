"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { AuroraBlur } from "./AuroraBlur";
import { GrainMass } from "./GrainMass";

const emptySubscribe = () => () => {};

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
      {/* Layer 1: Soft, organic Aurora Blur shader */}
      <div className="absolute inset-0">
        <AuroraBlur
          theme={activeTheme}
          speed={0.32}
          noiseScale={3.1}
          brightness={0.92}
          grain={0.55}
          curtains={0.42}
          stars={0.45}
          cursorInteraction
          cursorGlow={0.55}
          cursorWarp={0.4}
        />
      </div>

      {/* Layer 2: Flowing, billowing Grain Mass silk particles */}
      <div className="absolute inset-0">
        <GrainMass
          theme={activeTheme}
          strands={15}
          grainSize={1.25}
          opacity={activeTheme === "dark" ? 0.78 : 0.65}
          billow={1.0}
          interactive
        />
      </div>

      {/* Layer 3: Subtle readability veil so typography stays crisp */}
      <div
        className="absolute inset-0 transition-colors duration-500"
        style={{
          background:
            activeTheme === "dark"
              ? "radial-gradient(ellipse 85% 70% at 50% 25%, rgba(10,10,12,0.08) 0%, rgba(10,10,12,0.62) 100%)"
              : "radial-gradient(ellipse 85% 70% at 50% 25%, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.68) 100%)",
        }}
      />
    </div>
  );
}
