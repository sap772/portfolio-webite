export interface Frame {
  /** Seconds since the previous frame, clamped so a stalled tab never jumps. */
  dt: number;
  /** Seconds of visible animation time. Constant when motion is reduced. */
  time: number;
  /** True when the user prefers reduced motion: draw one settled frame. */
  still: boolean;
}

export interface FrameLoop {
  /** Redraw soon. Only matters while the loop is resting (reduced motion). */
  invalidate: () => void;
  destroy: () => void;
}

const STILL_TIME = 4;
const MAX_DT = 1 / 20;

/**
 * requestAnimationFrame loop shared by the background layers. Pauses while the
 * tab is hidden, and with prefers-reduced-motion draws only when something
 * outside the animation changes (scroll, resize, theme).
 */
export function createFrameLoop(draw: (frame: Frame) => void): FrameLoop {
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let animId = 0;
  let last = 0;
  let time = 0;

  const tick = (now: number) => {
    animId = 0;
    const still = motionQuery.matches;
    const dt = last ? Math.min((now - last) / 1000, MAX_DT) : 1 / 60;
    last = now;
    time += dt;
    draw({ dt, time: still ? STILL_TIME : time, still });
    if (!still) invalidate();
  };

  const invalidate = () => {
    if (!animId && !document.hidden) animId = requestAnimationFrame(tick);
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      cancelAnimationFrame(animId);
      animId = 0;
      last = 0;
    } else {
      invalidate();
    }
  };

  document.addEventListener("visibilitychange", onVisibilityChange);
  motionQuery.addEventListener("change", invalidate);
  window.addEventListener("scroll", invalidate, { passive: true });
  invalidate();

  return {
    invalidate,
    destroy: () => {
      cancelAnimationFrame(animId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery.removeEventListener("change", invalidate);
      window.removeEventListener("scroll", invalidate);
    },
  };
}

/** 0 at the top of the page, easing to 1 once the hero has scrolled away. */
export function heroScrollProgress(): number {
  const x = Math.min(
    1,
    Math.max(0, window.scrollY / Math.max(window.innerHeight * 0.85, 1))
  );
  return x * x * (3 - 2 * x);
}
