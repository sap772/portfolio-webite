"use client";

import { useEffect, useRef } from "react";
import { createFrameLoop, heroScrollProgress, type FrameLoop } from "./frameLoop";

interface GrainMassProps {
  theme?: "light" | "dark";
  strands?: number;
  grainSize?: number;
  opacity?: number;
  interactive?: boolean;
  className?: string;
}

interface Grain {
  strand: number;
  u: number; // position along the strand [0..1]
  jitter: number; // small offset from the strand, px
  size: number;
  alpha: number;
  loose: boolean;
  age: number; // seconds since it detached
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Ripple {
  x: number;
  y: number;
  age: number;
}

const NODES = 40;

// Strand physics, in px and seconds. TENSION couples neighbouring nodes, so a
// disturbance travels along the line at about sqrt(TENSION) nodes per second.
const STEP = 1 / 120;
const TENSION = 900;
const RESTORE = 13;
const DAMPING = 3.4;

const WAKE_RADIUS = 105;
const WAKE_DRAG = 8;
const WAKE_PARTING = 450;
const MAX_POINTER_SPEED = 1500;

const RIPPLE_SPEED = 760;
const RIPPLE_WIDTH = 46;
const RIPPLE_FORCE = 7000;
const RIPPLE_LIFE = 1.5;

const SHED_SPEED = 520;
const SHED_RATE = 2.6; // chance per second at the centre of a fast wake

const TAU = Math.PI * 2;

function catmullRom(a: number, b: number, c: number, d: number, t: number) {
  return (
    b +
    0.5 *
      t *
      (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  );
}

export function GrainMass({
  theme = "dark",
  strands = 18,
  grainSize = 1.1,
  opacity = 1,
  interactive = true,
  className = "",
}: GrainMassProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  const loopRef = useRef<FrameLoop | null>(null);

  useEffect(() => {
    themeRef.current = theme;
    loopRef.current?.invalidate();
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const count = strands * NODES;
    // Rest position, displacement, velocity and final position of every node
    const restX = new Float32Array(count);
    const restY = new Float32Array(count);
    const ox = new Float32Array(count);
    const oy = new Float32Array(count);
    const vx = new Float32Array(count);
    const vy = new Float32Array(count);
    const px = new Float32Array(count);
    const py = new Float32Array(count);

    let width = 0;
    let height = 0;
    let grains: Grain[] = [];
    let ripples: Ripple[] = [];
    let accumulator = 0;

    const pointer = { x: 0, y: 0, lastX: 0, lastY: 0, vx: 0, vy: 0, active: false };

    // Runs low under the hero copy, then climbs the right-hand side.
    const computeRest = (time: number) => {
      const rise = width < 768 ? 0.4 : 0.8;
      for (let s = 0; s < strands; s++) {
        const norm = strands > 1 ? s / (strands - 1) - 0.5 : 0;
        for (let i = 0; i < NODES; i++) {
          const u = i / (NODES - 1);
          const pinch = (u - 0.46) / 0.24;
          const spread = 0.25 - 0.15 * Math.exp(-pinch * pinch);
          const flow =
            Math.sin(u * 4.6 + time * 0.42 + norm * 2.2) * 0.024 +
            Math.sin(u * 8.4 - time * 0.3 + norm * 4.4) * 0.009;
          const k = s * NODES + i;
          restX[k] = (u * 1.12 - 0.06) * width;
          restY[k] =
            (1 - rise * Math.pow(u, 2.3) + norm * spread + flow) * height;
        }
      }
    };

    const stepStrands = () => {
      const speed = Math.hypot(pointer.vx, pointer.vy);
      const reach = WAKE_RADIUS * 2.2;

      for (let s = 0; s < strands; s++) {
        // End nodes sit off-screen and stay pinned
        for (let i = 1; i < NODES - 1; i++) {
          const k = s * NODES + i;
          let ax =
            (ox[k - 1] + ox[k + 1] - 2 * ox[k]) * TENSION -
            ox[k] * RESTORE -
            vx[k] * DAMPING;
          let ay =
            (oy[k - 1] + oy[k + 1] - 2 * oy[k]) * TENSION -
            oy[k] * RESTORE -
            vy[k] * DAMPING;

          const x = restX[k] + ox[k];
          const y = restY[k] + oy[k];

          if (pointer.active) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            if (Math.abs(dx) < reach && Math.abs(dy) < reach) {
              const distSq = dx * dx + dy * dy;
              const fall = Math.exp(-distSq / (WAKE_RADIUS * WAKE_RADIUS));
              // Softened direction: no sign flip as the cursor crosses a line
              const part =
                (fall * (WAKE_PARTING + speed * 0.5)) / (Math.sqrt(distSq) + 28);
              ax += pointer.vx * fall * WAKE_DRAG + dx * part;
              ay += pointer.vy * fall * WAKE_DRAG + dy * part;
            }
          }

          for (const r of ripples) {
            const dx = x - r.x;
            const dy = y - r.y;
            const dist = Math.sqrt(dx * dx + dy * dy) + 1;
            const band = (dist - r.age * RIPPLE_SPEED) / RIPPLE_WIDTH;
            if (band > -3 && band < 3) {
              const push =
                Math.exp(-band * band - r.age * 2.6) * RIPPLE_FORCE;
              ax += (dx / dist) * push;
              ay += (dy / dist) * push;
            }
          }

          vx[k] += ax * STEP;
          vy[k] += ay * STEP;
        }
      }

      for (let k = 0; k < count; k++) {
        ox[k] += vx[k] * STEP;
        oy[k] += vy[k] * STEP;
      }
      for (const r of ripples) r.age += STEP;
    };

    const buildGrains = () => {
      const area = Math.min(1.3, Math.max(0.4, (width * height) / (1440 * 900)));
      const total = Math.round(strands * 26 * area);
      grains = Array.from({ length: total }, (_, i) => ({
        strand: i % strands,
        u: Math.random(),
        jitter: (Math.random() - 0.5) * 3,
        size: grainSize * (0.9 + Math.random() * 0.2),
        alpha: 0.5 + Math.random() * 0.5,
        loose: false,
        age: 0,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      }));
    };

    const updateGrain = (g: Grain, dt: number) => {
      // Same Catmull-Rom curve the strands are stroked with
      const f = g.u * (NODES - 1);
      const i = Math.min(NODES - 2, Math.floor(f));
      const t = f - i;
      const base = g.strand * NODES;
      const a = base + Math.max(0, i - 1);
      const b = base + i;
      const c = b + 1;
      const d = base + Math.min(NODES - 1, i + 2);
      const homeX = catmullRom(px[a], px[b], px[c], px[d], t);
      const homeY = catmullRom(py[a], py[b], py[c], py[d], t) + g.jitter;

      if (!g.loose) {
        g.x = homeX;
        g.y = homeY;
        const speed = Math.hypot(pointer.vx, pointer.vy);
        if (pointer.active && speed > SHED_SPEED) {
          const dx = homeX - pointer.x;
          const dy = homeY - pointer.y;
          const fall = Math.exp(
            -(dx * dx + dy * dy) / (WAKE_RADIUS * WAKE_RADIUS)
          );
          if (Math.random() < fall * SHED_RATE * dt) {
            const carry = 0.12 + Math.random() * 0.2;
            g.loose = true;
            g.age = 0;
            g.vx = vx[b] + pointer.vx * carry + (Math.random() - 0.5) * 60;
            g.vy = vy[b] + pointer.vy * carry + (Math.random() - 0.5) * 60;
          }
        }
        return;
      }

      // Drift first, then an increasingly firm, critically damped pull home
      g.age += dt;
      const pull = Math.min(60, 1.5 + g.age * g.age * 14);
      const drag = 2 * Math.sqrt(pull);
      g.vx += ((homeX - g.x) * pull - g.vx * drag) * dt;
      g.vy += ((homeY - g.y) * pull - g.vy * drag) * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      if (g.age > 0.8 && Math.hypot(homeX - g.x, homeY - g.y) < 0.6) {
        g.loose = false;
      }
    };

    const strandGradient = (rgb: string) => {
      // Fades out at both edges and stays quiet under the left-aligned copy
      const gradient = ctx.createLinearGradient(0, 0, width, 0);
      const stops: [number, number][] = [
        [0, 0],
        [0.18, 0.5],
        [0.5, 0.75],
        [0.75, 1],
        [1, 0.6],
      ];
      for (const [at, a] of stops) {
        gradient.addColorStop(at, `rgba(${rgb}, ${a})`);
      }
      return gradient;
    };

    let palettes: Record<"light" | "dark", CanvasGradient[]> | null = null;

    const draw = (presence: number) => {
      if (!palettes) return;
      const isDark = themeRef.current === "dark";
      const [deep, accent, bright] = palettes[isDark ? "dark" : "light"];
      const minAlpha = isDark ? 0.13 : 0.08;
      const maxAlpha = isDark ? 0.24 : 0.16;

      ctx.clearRect(0, 0, width, height);
      ctx.lineJoin = "round";

      for (let s = 0; s < strands; s++) {
        const lead = s % 6 === 2;
        const weight = lead ? 1 : 0.5 + 0.5 * Math.sin(s * 2.4);
        ctx.strokeStyle = lead ? bright : s % 3 === 0 ? deep : accent;
        ctx.globalAlpha =
          (minAlpha + (maxAlpha - minAlpha) * weight) * opacity * presence;
        ctx.lineWidth = 0.6 + 0.5 * weight;

        const base = s * NODES;
        ctx.beginPath();
        ctx.moveTo(px[base], py[base]);
        for (let i = 0; i < NODES - 1; i++) {
          const a = base + Math.max(0, i - 1);
          const b = base + i;
          const c = b + 1;
          const d = base + Math.min(NODES - 1, i + 2);
          ctx.bezierCurveTo(
            px[b] + (px[c] - px[a]) / 6,
            py[b] + (py[c] - py[a]) / 6,
            px[c] - (px[d] - px[b]) / 6,
            py[c] - (py[d] - py[b]) / 6,
            px[c],
            py[c]
          );
        }
        ctx.stroke();
      }

      ctx.fillStyle = bright;
      const grainAlpha = (isDark ? 0.5 : 0.36) * opacity * presence;
      for (const g of grains) {
        ctx.globalAlpha = g.alpha * grainAlpha;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.size / 2, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const loop = createFrameLoop(({ dt, time, still }) => {
      computeRest(time);

      if (still) {
        ox.fill(0);
        oy.fill(0);
        vx.fill(0);
        vy.fill(0);
        ripples = [];
        pointer.active = false;
        for (const g of grains) g.loose = false;
      } else {
        // Pointer velocity, smoothed over a few frames and capped
        const blend = 1 - Math.exp(-dt * 24);
        let tvx = (pointer.x - pointer.lastX) / dt;
        let tvy = (pointer.y - pointer.lastY) / dt;
        const speed = Math.hypot(tvx, tvy);
        if (speed > MAX_POINTER_SPEED) {
          tvx *= MAX_POINTER_SPEED / speed;
          tvy *= MAX_POINTER_SPEED / speed;
        }
        pointer.vx += (tvx - pointer.vx) * blend;
        pointer.vy += (tvy - pointer.vy) * blend;
        pointer.lastX = pointer.x;
        pointer.lastY = pointer.y;

        // Fixed step, so 60 Hz and 120 Hz displays feel the same
        accumulator += dt;
        while (accumulator >= STEP) {
          stepStrands();
          accumulator -= STEP;
        }
        ripples = ripples.filter((r) => r.age < RIPPLE_LIFE);
      }

      for (let k = 0; k < count; k++) {
        px[k] = restX[k] + ox[k];
        py[k] = restY[k] + oy[k];
      }
      for (const g of grains) updateGrain(g, dt);
      draw(1 - 0.72 * heroScrollProgress());
    });
    loopRef.current = loop;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const resized = width !== window.innerWidth;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      palettes = {
        dark: ["79, 70, 229", "129, 140, 248", "214, 219, 250"].map(strandGradient),
        light: ["129, 140, 248", "79, 70, 229", "49, 46, 129"].map(strandGradient),
      };
      // Mobile browser bars only change the height; keep the grains then
      if (resized) buildGrains();
      loop.invalidate();
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (!pointer.active) {
        pointer.lastX = e.clientX;
        pointer.lastY = e.clientY;
        pointer.vx = 0;
        pointer.vy = 0;
        pointer.active = true;
      }
    };
    const onPointerGone = () => {
      pointer.active = false;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") pointer.active = false;
    };
    const onPointerDown = (e: PointerEvent) => {
      ripples = [...ripples.slice(-2), { x: e.clientX, y: e.clientY, age: 0 }];
    };

    resize();
    window.addEventListener("resize", resize);
    if (interactive) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerdown", onPointerDown, { passive: true });
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerGone);
      document.documentElement.addEventListener("pointerleave", onPointerGone);
    }

    return () => {
      loop.destroy();
      loopRef.current = null;
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerGone);
      document.documentElement.removeEventListener("pointerleave", onPointerGone);
    };
  }, [strands, grainSize, opacity, interactive]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}
