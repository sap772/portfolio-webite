"use client";

import { useEffect, useRef } from "react";
import { createFrameLoop, heroScrollProgress, type FrameLoop } from "./frameLoop";

interface AuroraBlurProps {
  theme?: "light" | "dark";
  speed?: number;
  cursorInteraction?: boolean;
  className?: string;
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// A thin luminous horizon arc in the upper-right corner. The canvas is
// transparent everywhere else, so the page's own --background shows through
// untouched (exactly #0a0a0a / #ffffff).
const FRAGMENT_SHADER = `
  precision highp float;

  uniform vec2 u_resolution;
  uniform float u_pixel;      // one CSS pixel, in units of canvas height
  uniform float u_time;
  uniform vec2 u_mouse;       // same units as p
  uniform float u_mouseActive;
  uniform float u_isDark;
  uniform float u_presence;

  float hash1(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec2 p = gl_FragCoord.xy / u_resolution.y;
    float aspect = u_resolution.x / u_resolution.y;

    // Large circle centred beyond the corner; shrinks on narrow screens.
    float s = min(1.0, 0.35 + 0.42 * aspect);
    vec2 q = p - vec2(aspect + 0.35 * s, 1.0 + 0.45 * s);
    float angle = atan(-q.y, -q.x);
    float breathe = sin(angle * 5.0 + u_time * 0.5) * 0.004;
    float d = length(q) - (1.0 + breathe) * s; // < 0 towards the corner

    // Brightest around the middle of the arc, drifting slowly along it
    float focus = (angle - 0.80 - 0.10 * sin(u_time * 0.35)) / 0.30;
    float along = exp(-focus * focus);

    float px = d / u_pixel;
    float line = exp(-px * px * 1.1);
    float px2 = (d + 0.022 * s) / u_pixel;
    float echo = exp(-px2 * px2 * 1.6);
    float sheen = d < 0.0 ? exp(d / (0.055 * s)) : exp(-d / (0.007 * s));

    // Tight specular glint: lights the arc itself, never the empty canvas
    vec2 m = p - u_mouse;
    float glint = exp(-dot(m, m) * 60.0) * u_mouseActive;

    vec3 indigo = vec3(0.310, 0.275, 0.898);  // #4f46e5
    vec3 accent = vec3(0.506, 0.549, 0.973);  // #818cf8
    vec3 silver = vec3(0.929, 0.929, 0.929);  // #ededed

    float wSheen = sheen * along * mix(0.10, 0.22, u_isDark);
    float wLine = line * (along * mix(0.42, 0.55, u_isDark) + glint * 0.45);
    float wEcho = echo * (along * 0.16 + glint * 0.20);

    // Cut the invisible tail so untouched areas stay exactly at base colour
    wSheen = max(0.0, wSheen - 0.006);

    vec3 hot = mix(indigo, mix(accent, silver, 0.55), u_isDark);
    float alpha = clamp(wSheen + wLine + wEcho, 0.0, 1.0);
    vec3 color = indigo * wSheen + hot * wLine + accent * wEcho;

    // Ultra-fine dither, only where the gradient could band
    float dither = (hash1(gl_FragCoord.xy) - 0.5) * 0.014;
    dither *= smoothstep(0.0, 0.02, wSheen);
    alpha = max(0.0, alpha + dither);
    color = max(vec3(0.0), color + indigo * dither);

    gl_FragColor = vec4(min(color, vec3(alpha)), alpha) * u_presence;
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
  speed = 1,
  cursorInteraction = true,
  className = "",
}: AuroraBlurProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  const loopRef = useRef<FrameLoop | null>(null);

  useEffect(() => {
    themeRef.current = theme;
    loopRef.current?.invalidate();
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (!gl) return;

    const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = gl.createProgram();
    if (!vert || !frag || !program) return;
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
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    );
    const posLoc = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const uResolution = uniform("u_resolution");
    const uPixel = uniform("u_pixel");
    const uTime = uniform("u_time");
    const uMouse = uniform("u_mouse");
    const uMouseActive = uniform("u_mouseActive");
    const uIsDark = uniform("u_isDark");
    const uPresence = uniform("u_presence");

    const mouse = { x: 0, y: 0, tx: 0, ty: 0, active: 0, targetActive: 0 };

    const loop = createFrameLoop(({ dt, time, still }) => {
      const follow = 1 - Math.exp(-dt * 9);
      mouse.x += (mouse.tx - mouse.x) * follow;
      mouse.y += (mouse.ty - mouse.y) * follow;
      mouse.active += (mouse.targetActive - mouse.active) * follow;

      const height = Math.max(window.innerHeight, 1);
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uPixel, 1 / height);
      gl.uniform1f(uTime, time * speed);
      gl.uniform2f(uMouse, mouse.x / height, 1 - mouse.y / height);
      gl.uniform1f(uMouseActive, still ? 0 : mouse.active);
      gl.uniform1f(uIsDark, themeRef.current === "dark" ? 1 : 0);
      gl.uniform1f(uPresence, 1 - 0.72 * heroScrollProgress());
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    loopRef.current = loop;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      loop.invalidate();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mouse.tx = e.clientX;
      mouse.ty = e.clientY;
      if (mouse.active < 0.01) {
        mouse.x = mouse.tx;
        mouse.y = mouse.ty;
      }
      mouse.targetActive = 1;
    };
    const onPointerLeave = () => {
      mouse.targetActive = 0;
    };

    resize();
    window.addEventListener("resize", resize);
    if (cursorInteraction) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onPointerLeave);
    }

    return () => {
      loop.destroy();
      loopRef.current = null;
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
    };
  }, [speed, cursorInteraction]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}
