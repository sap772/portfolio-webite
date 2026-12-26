"use client";

import { useEffect, useRef } from "react";

interface AuroraBlurProps {
  theme?: "light" | "dark";
  speed?: number;
  noiseScale?: number;
  brightness?: number;
  grain?: number;
  curtains?: number;
  stars?: number;
  cursorInteraction?: boolean;
  cursorGlow?: number;
  cursorWarp?: number;
  className?: string;
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 v_uv;

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform vec2 u_mouse;
  uniform vec2 u_mouseVel;
  uniform float u_mouseActive;
  uniform float u_isDark;
  uniform float u_noiseScale;
  uniform float u_brightness;
  uniform float u_grain;
  uniform float u_curtains;
  uniform float u_stars;
  uniform float u_cursorGlow;
  uniform float u_cursorWarp;

  // Hash & 2D Simplex-like gradient noise
  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
  }

  float hash1(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);

    float a = dot(hash2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
    float b = dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
    float c = dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
    float d = dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 0.5 + 0.5;
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  float auroraBand(vec2 uv, float t, float offset, float scale, float speedMul) {
    vec2 p = vec2(uv.x * scale * 0.72 + t * 0.09 * speedMul + offset, uv.y * scale * 0.42 - t * 0.05 * speedMul);
    float warp = fbm(p + vec2(offset * 1.7, t * 0.04));
    float n = fbm(p + vec2(warp * 1.45, -warp * 0.85));

    // Soft vertical curtain shimmer
    float curtainWave = sin(uv.x * 16.0 + warp * 5.0 + t * 0.35 + offset * 4.0) * 0.5 + 0.5;
    float curtain = mix(1.0, 0.68 + 0.48 * pow(curtainWave, 2.0), u_curtains);

    // Shape into a luminous drifting ribbon
    float bandCenter = 0.56 + 0.16 * sin(uv.x * 2.2 + t * 0.18 + offset * 3.1) + (warp - 0.5) * 0.28;
    float dist = abs(uv.y - bandCenter);
    float ribbon = exp(-dist * dist * 6.5);

    return smoothstep(0.18, 0.88, n) * ribbon * curtain;
  }

  void main() {
    vec2 uv = v_uv;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 p = vec2((uv.x - 0.5) * aspect + 0.5, uv.y);

    // Interactive cursor warp & luminous swell
    vec2 m = vec2((u_mouse.x - 0.5) * aspect + 0.5, u_mouse.y);
    vec2 toMouse = p - m;
    float mDist = length(toMouse);
    float mFalloff = exp(-mDist * mDist * 7.5) * u_mouseActive;

    vec2 warpedUv = uv - u_mouseVel * mFalloff * u_cursorWarp * 0.16;
    warpedUv += normalize(toMouse + 0.0001) * mFalloff * u_cursorWarp * 0.018;

    float t = u_time;

    // 4 layered aurora bands with distinct drift speeds
    float b1 = auroraBand(warpedUv, t, 0.0, u_noiseScale * 0.75, 1.0);
    float b2 = auroraBand(warpedUv + vec2(0.12, -0.06), t, 2.4, u_noiseScale * 0.92, -0.82);
    float b3 = auroraBand(warpedUv + vec2(-0.08, 0.08), t, 4.9, u_noiseScale * 0.68, 0.65);
    float b4 = auroraBand(warpedUv + vec2(0.05, 0.02), t, 7.3, u_noiseScale * 1.1, -0.55);

    // Soft vertical fade so lower content remains crisp and calm
    float verticalMask = smoothstep(0.02, 0.58, uv.y) * smoothstep(1.18, 0.28, uv.y);

    // Dark theme palette: obsidian sky + indigo, teal-emerald, electric sky, soft violet
    vec3 darkBg = vec3(0.039, 0.039, 0.045);
    vec3 darkSkyLow = vec3(0.075, 0.055, 0.145);
    vec3 darkSkyHigh = vec3(0.035, 0.065, 0.095);

    vec3 dCol1 = vec3(0.388, 0.400, 0.945); // Indigo (#6366f1)
    vec3 dCol2 = vec3(0.110, 0.820, 0.720); // Aurora teal (#1cd1b8)
    vec3 dCol3 = vec3(0.659, 0.333, 0.969); // Violet (#a855f7)
    vec3 dCol4 = vec3(0.220, 0.741, 0.973); // Luminous sky (#38bdf8)

    vec3 darkSky = mix(darkBg, darkSkyLow, smoothstep(0.0, 0.65, uv.y) * 0.55);
    darkSky = mix(darkSky, darkSkyHigh, smoothstep(0.45, 1.0, uv.y) * 0.65);

    vec3 darkAurora = (b1 * dCol1 * 1.05 + b2 * dCol2 * 0.92 + b3 * dCol3 * 0.85 + b4 * dCol4 * 0.75);
    darkAurora *= (0.45 + 0.55 * verticalMask);
    darkAurora *= (1.0 + mFalloff * u_cursorGlow * 0.75);

    // Soft filmic roll-off so highlights stay dreamy instead of clipping
    vec3 darkCombined = darkSky + darkAurora * u_brightness * 0.62;
    darkCombined = darkCombined / (1.0 + darkCombined * 0.28);

    // Subtle twinkling stars in darker upper sky (dark mode only)
    if (u_stars > 0.001 && u_isDark > 0.5) {
      vec2 starGrid = floor(uv * vec2(150.0, 95.0));
      vec2 starCell = fract(uv * vec2(150.0, 95.0)) - 0.5;
      float rnd = hash1(starGrid);
      if (rnd > 0.986) {
        float twinkle = 0.55 + 0.45 * sin(t * (1.2 + rnd * 3.0) + rnd * 62.8);
        float starDot = smoothstep(0.18, 0.0, length(starCell));
        float skyVisibility = smoothstep(0.35, 0.95, uv.y);
        darkCombined += vec3(0.86, 0.91, 1.0) * starDot * twinkle * skyVisibility * u_stars * 0.55;
      }
    }

    // Light theme palette: crisp alabaster with soft watercolor aurora washes
    vec3 lightBg = vec3(0.992, 0.993, 1.0);
    vec3 lCol1 = vec3(0.490, 0.478, 0.960); // Soft indigo
    vec3 lCol2 = vec3(0.280, 0.800, 0.860); // Soft aqua
    vec3 lCol3 = vec3(0.750, 0.550, 0.970); // Soft lavender
    vec3 lCol4 = vec3(0.400, 0.720, 0.980); // Soft sky

    vec3 lightWash = lightBg;
    float lightStrength = (0.35 + 0.65 * verticalMask) * (1.0 + mFalloff * u_cursorGlow * 0.45);
    lightWash = mix(lightWash, lCol1, clamp(b1 * 0.20 * lightStrength, 0.0, 0.28));
    lightWash = mix(lightWash, lCol2, clamp(b2 * 0.16 * lightStrength, 0.0, 0.24));
    lightWash = mix(lightWash, lCol3, clamp(b3 * 0.15 * lightStrength, 0.0, 0.22));
    lightWash = mix(lightWash, lCol4, clamp(b4 * 0.14 * lightStrength, 0.0, 0.20));

    vec3 color = mix(lightWash, darkCombined, u_isDark);

    // Subtle organic film grain
    float grainNoise = (hash1(gl_FragCoord.xy + fract(t * 0.17) * 100.0) - 0.5);
    color += grainNoise * u_grain * mix(0.028, 0.042, u_isDark);

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function AuroraBlur({
  theme = "dark",
  speed = 0.35,
  noiseScale = 3.2,
  brightness = 0.9,
  grain = 0.55,
  curtains = 0.45,
  stars = 0.5,
  cursorInteraction = true,
  cursorGlow = 0.55,
  cursorWarp = 0.45,
  className = "",
}: AuroraBlurProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });

    if (!gl) return;

    const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vert || !frag) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, "u_resolution");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uMouse = gl.getUniformLocation(program, "u_mouse");
    const uMouseVel = gl.getUniformLocation(program, "u_mouseVel");
    const uMouseActive = gl.getUniformLocation(program, "u_mouseActive");
    const uIsDark = gl.getUniformLocation(program, "u_isDark");
    const uNoiseScale = gl.getUniformLocation(program, "u_noiseScale");
    const uBrightness = gl.getUniformLocation(program, "u_brightness");
    const uGrain = gl.getUniformLocation(program, "u_grain");
    const uCurtains = gl.getUniformLocation(program, "u_curtains");
    const uStars = gl.getUniformLocation(program, "u_stars");
    const uCursorGlow = gl.getUniformLocation(program, "u_cursorGlow");
    const uCursorWarp = gl.getUniformLocation(program, "u_cursorWarp");

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let animId = 0;
    const startTime = performance.now();
    let isDarkSmooth = themeRef.current === "dark" ? 1 : 0;

    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, vx: 0, vy: 0, active: 0, targetActive: 0 };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.floor(window.innerWidth * dpr));
      const h = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!cursorInteraction) return;
      const nx = e.clientX / Math.max(window.innerWidth, 1);
      const ny = 1.0 - e.clientY / Math.max(window.innerHeight, 1);
      mouse.vx = Math.max(-1, Math.min(1, (nx - mouse.tx) * 8));
      mouse.vy = Math.max(-1, Math.min(1, (ny - mouse.ty) * 8));
      mouse.tx = nx;
      mouse.ty = ny;
      mouse.targetActive = 1;
    };

    const onPointerLeave = () => {
      mouse.targetActive = 0;
    };

    resize();
    window.addEventListener("resize", resize);
    if (cursorInteraction) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerleave", onPointerLeave);
    }

    const render = (now: number) => {
      if (document.hidden) {
        animId = requestAnimationFrame(render);
        return;
      }

      const elapsed = prefersReducedMotion ? 12.0 : ((now - startTime) / 1000) * speed;

      const targetDark = themeRef.current === "dark" ? 1 : 0;
      isDarkSmooth += (targetDark - isDarkSmooth) * 0.08;

      mouse.x += (mouse.tx - mouse.x) * 0.06;
      mouse.y += (mouse.ty - mouse.y) * 0.06;
      mouse.vx *= 0.92;
      mouse.vy *= 0.92;
      mouse.active += (mouse.targetActive - mouse.active) * 0.05;

      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform2f(uMouseVel, mouse.vx, mouse.vy);
      gl.uniform1f(uMouseActive, cursorInteraction ? mouse.active : 0);
      gl.uniform1f(uIsDark, isDarkSmooth);
      gl.uniform1f(uNoiseScale, noiseScale);
      gl.uniform1f(uBrightness, brightness);
      gl.uniform1f(uGrain, grain);
      gl.uniform1f(uCurtains, curtains);
      gl.uniform1f(uStars, stars);
      gl.uniform1f(uCursorGlow, cursorGlow);
      gl.uniform1f(uCursorWarp, cursorWarp);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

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
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
    };
  }, [
    speed,
    noiseScale,
    brightness,
    grain,
    curtains,
    stars,
    cursorInteraction,
    cursorGlow,
    cursorWarp,
  ]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}
