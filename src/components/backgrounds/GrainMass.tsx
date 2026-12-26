"use client";

import { useEffect, useRef } from "react";

interface GrainMassProps {
  theme?: "light" | "dark";
  strands?: number;
  grainSize?: number;
  opacity?: number;
  billow?: number;
  interactive?: boolean;
  className?: string;
}

interface SilkParticle {
  u: number; // position along strand [0..1]
  strand: number; // strand index [0..strands-1]
  layer: number; // depth layer [0..2]
  jitter: number; // perpendicular scatter
  phase: number;
  size: number;
  ox: number; // interactive displacement x
  oy: number; // interactive displacement y
  vx: number; // interactive velocity x
  vy: number; // interactive velocity y
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function GrainMass({
  theme = "dark",
  strands = 15,
  grainSize = 1.2,
  opacity = 0.72,
  billow = 1.0,
  interactive = true,
  className = "",
}: GrainMassProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles: SilkParticle[] = [];
    let animId = 0;

    const pointer = {
      x: -9999,
      y: -9999,
      prevX: -9999,
      prevY: -9999,
      active: false,
    };

    const pulse = {
      x: 0,
      y: 0,
      strength: 0,
    };

    const buildParticles = () => {
      const areaFactor = Math.min(1.25, Math.max(0.55, (width * height) / (1440 * 900)));
      const pointsPerStrand = Math.floor(88 * areaFactor);
      const layers = 3;
      const next: SilkParticle[] = [];

      for (let layer = 0; layer < layers; layer++) {
        for (let s = 0; s < strands; s++) {
          for (let i = 0; i < pointsPerStrand; i++) {
            const u = i / (pointsPerStrand - 1);
            next.push({
              u,
              strand: s,
              layer,
              jitter: (Math.random() - 0.5) * 16,
              phase: Math.random() * Math.PI * 2,
              size: grainSize * (0.72 + Math.random() * 0.65),
              ox: 0,
              oy: 0,
              vx: 0,
              vy: 0,
            });
          }
        }
      }
      particles = next;
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildParticles();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      pointer.prevX = pointer.active ? pointer.x : e.clientX;
      pointer.prevY = pointer.active ? pointer.y : e.clientY;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      pulse.x = e.clientX;
      pulse.y = e.clientY;
      pulse.strength = 1.0;
    };

    resize();
    window.addEventListener("resize", resize);
    if (interactive) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerleave", onPointerLeave);
      window.addEventListener("pointerdown", onPointerDown, { passive: true });
    }

    const startTime = performance.now();

    const render = (now: number) => {
      if (document.hidden) {
        animId = requestAnimationFrame(render);
        return;
      }

      const t = prefersReducedMotion ? 4.2 : (now - startTime) * 0.00055;
      const isDark = themeRef.current === "dark";

      ctx.clearRect(0, 0, width, height);

      // Subtle pointer velocity for stirring silk threads
      const pvx = pointer.active ? (pointer.x - pointer.prevX) * 0.45 : 0;
      const pvy = pointer.active ? (pointer.y - pointer.prevY) * 0.45 : 0;
      pointer.prevX = pointer.x;
      pointer.prevY = pointer.y;

      const stirRadius = Math.min(width, height) * 0.2;
      const stirRadiusSq = stirRadius * stirRadius;

      // Color endpoints: light highlights -> deep indigo/teal silk
      // Dark mode glows softly; light mode builds like fine translucent ink
      const cLight = isDark ? [196, 212, 255] : [79, 70, 229];
      const cMid = isDark ? [129, 140, 248] : [99, 102, 241];
      const cDeep = isDark ? [45, 212, 191] : [14, 165, 233];

      const scrollFade = Math.max(0.28, 1 - window.scrollY / (height * 1.4));

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const strandNorm = strands > 1 ? p.strand / (strands - 1) : 0.5;
        const layerOffset = (p.layer - 1) * 0.65;

        // Sweep composition: broad silk ribbon curving diagonally across viewport
        const xBase = (p.u * 1.18 - 0.09) * width;
        const diagonal = lerp(height * 0.72, height * 0.24, p.u);

        const wave1 =
          Math.sin(p.u * 4.4 + t * (1.1 + p.layer * 0.18) + layerOffset + strandNorm * 1.65) *
          (42 + p.layer * 18) *
          billow;
        const wave2 =
          Math.cos(p.u * 8.2 - t * 0.75 + strandNorm * 3.1 + p.layer) *
          18 *
          billow;

        // Ribbon width swells gently in the middle and tapers softly toward edges
        const envelope = Math.sin(p.u * Math.PI);
        const ribbonSpread = (strandNorm - 0.5) * (height * 0.24 * (0.45 + 0.65 * envelope));

        // Subtle vertical fold compression creates realistic silk pleats & highlights
        const fold = Math.sin(p.u * 5.2 + strandNorm * 4.5 + t * 0.9 + layerOffset);
        const yBase = diagonal + wave1 + wave2 + ribbonSpread + fold * 14 + p.jitter * 0.55;

        // Pointer stir physics: loosens silk into drifting dust that settles back
        if (interactive && !prefersReducedMotion) {
          if (pointer.active) {
            const dx = xBase + p.ox - pointer.x;
            const dy = yBase + p.oy - pointer.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < stirRadiusSq && distSq > 0.01) {
              const dist = Math.sqrt(distSq);
              const force = (1 - dist / stirRadius) * 2.6;
              p.vx += (dx / dist) * force * 0.9 + pvx * force * 0.32;
              p.vy += (dy / dist) * force * 0.9 + pvy * force * 0.32;
            }
          }

          // Click/tap breathe-out ripple
          if (pulse.strength > 0.01) {
            const dx = xBase + p.ox - pulse.x;
            const dy = yBase + p.oy - pulse.y;
            const dist = Math.sqrt(dx * dx + dy * dy) + 1;
            const ripple = Math.exp(-dist * 0.0045) * pulse.strength * 4.5;
            p.vx += (dx / dist) * ripple;
            p.vy += (dy / dist) * ripple;
          }

          // Spring back to silk strand with silky damping
          p.vx += -p.ox * 0.032;
          p.vy += -p.oy * 0.032;
          p.vx *= 0.87;
          p.vy *= 0.87;
          p.ox += p.vx;
          p.oy += p.vy;
        }

        const x = xBase + p.ox;
        const y = yBase + p.oy;

        // Directional silk lighting: folds facing upper-left catch crisp highlights
        const lightShade = Math.max(0, Math.min(1, 0.5 + fold * 0.5));
        const gradMix = p.u * 0.65 + strandNorm * 0.35;

        const r = Math.round(
          lerp(lerp(cDeep[0], cMid[0], gradMix), cLight[0], lightShade * 0.72)
        );
        const g = Math.round(
          lerp(lerp(cDeep[1], cMid[1], gradMix), cLight[1], lightShade * 0.72)
        );
        const b = Math.round(
          lerp(lerp(cDeep[2], cMid[2], gradMix), cLight[2], lightShade * 0.72)
        );

        const edgeFade = Math.sin(p.u * Math.PI);
        const depthAlpha = p.layer === 1 ? 1.0 : p.layer === 0 ? 0.62 : 0.78;
        const baseAlpha = isDark ? 0.56 : 0.34;
        const alpha =
          baseAlpha *
          opacity *
          scrollFade *
          edgeFade *
          depthAlpha *
          (0.45 + 0.55 * lightShade);

        if (alpha <= 0.015) continue;

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.fillRect(x, y, p.size, p.size);
      }

      pulse.strength *= 0.88;

      if (!prefersReducedMotion) {
        animId = requestAnimationFrame(render);
      }
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [strands, grainSize, opacity, billow, interactive]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}
