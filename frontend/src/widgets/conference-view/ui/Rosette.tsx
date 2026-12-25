import { useEffect, useRef } from "react";
import { sectionGlow } from "~shared/lib/sectionInk";

export interface RosetteBand {
  id: number;
  title: string;
  talks: number;
}

interface RosetteProps {
  /** The pattern is drawn from the name, so every conference has its own */
  seed: string;
  bands: RosetteBand[];
  activeId: number | null;
  onActiveChange: (id: number | null) => void;
  onSelect: (id: number) => void;
  className?: string;
}

const COPIES = 5; // shifted copies of one curve make the woven look of a guilloché
const STEPS = 300;
const INNER = 0.2;
const DRAW_MS = 2200;

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Same seed, same sequence */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The sign of the conference: a guilloché rosette, the line pattern printed on diplomas.
 * One band per section; the more talks a section has, the wider its band.
 */
export function Rosette({ seed, bands, activeId, onActiveChange, onSelect, className }: RosetteProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(activeId);
  const redrawRef = useRef<() => void>(() => {});
  const bandAt = useRef<(e: { clientX: number; clientY: number }) => number | null>(() => null);

  useEffect(() => {
    activeRef.current = activeId;
    redrawRef.current();
  }, [activeId]);

  const key = bands.map((b) => `${b.id}:${b.talks}`).join();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || bands.length === 0) return;

    const next = random(hash(seed));
    const symmetry = 5 + Math.floor(next() * 5);
    const most = Math.max(1, ...bands.map((b) => b.talks));
    const weights = bands.map((b) => 1 + 0.9 * (b.talks / most));
    const total = weights.reduce((a, b) => a + b, 0);
    let edge = INNER;
    const shapes = bands.map((b, i) => {
      const width = ((1 - INNER) * weights[i]) / total;
      const shape = {
        id: b.id,
        from: edge,
        to: edge + width,
        petals: symmetry * (1 + Math.floor(next() * (i < bands.length / 3 ? 2 : 4))),
        ripple: symmetry * (1 + Math.floor(next() * 3)),
        spin: next() < 0.5 ? -1 : 1,
        phase: next() * Math.PI * 2,
        color: sectionGlow(b),
        lift: 0,
      };
      edge += width;
      return shape;
    });

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let size = 0;
    let frame = 0;
    let visible = true;
    const born = performance.now();
    let last = born;

    const draw = (now: number) => {
      const age = calm ? Infinity : now - born;
      const drift = calm ? 0 : (now - born) / 1000;
      const dt = Math.min(50, now - last);
      last = now;
      ctx.clearRect(0, 0, size, size);
      ctx.lineJoin = "round";
      const center = size / 2;
      const radius = center * 0.97;
      const active = activeRef.current;

      shapes.forEach((s, i) => {
        const target = s.id === active ? 1 : 0;
        s.lift = calm ? target : s.lift + (target - s.lift) * Math.min(1, dt / 140);
        const start = (i / shapes.length) * DRAW_MS * 0.45;
        const t = Math.max(0, Math.min(1, (age - start) / (DRAW_MS * 0.55)));
        if (t === 0) return;
        const swept = 1 - Math.pow(1 - t, 3);
        const steps = Math.ceil(STEPS * swept);
        const middle = ((s.from + s.to) / 2) * radius;
        const amplitude = (s.to - s.from) * radius * (0.72 + 0.25 * s.lift);

        ctx.strokeStyle = s.color;
        ctx.lineWidth = (0.75 + 0.75 * s.lift) * Math.max(1, size / 700);
        ctx.globalAlpha = active === null ? 0.62 : 0.2 + 0.8 * s.lift;
        for (let c = 0; c < COPIES; c++) {
          const shift = s.phase + (c / COPIES) * Math.PI * 2 + drift * 0.09 * s.spin;
          ctx.beginPath();
          for (let k = 0; k <= steps; k++) {
            const angle = (k / STEPS) * Math.PI * 2 - Math.PI / 2 + (i / shapes.length) * Math.PI;
            const wave = Math.sin(s.petals * angle + shift) * (0.72 + 0.28 * Math.cos(s.ripple * angle - shift));
            const r = middle + amplitude * wave;
            const x = center + r * Math.cos(angle);
            const y = center + r * Math.sin(angle);
            if (k === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      draw(now);
      frame = visible && !calm ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(loop);
    };
    redrawRef.current = wake;

    const resize = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      size = Math.round(canvas.clientWidth * ratio);
      canvas.width = canvas.height = size;
      wake();
    });
    resize.observe(canvas);
    // No work for a sign nobody sees
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    seen.observe(canvas);

    bandAt.current = (e) => {
      const box = canvas.getBoundingClientRect();
      const half = box.width / 2;
      const r = Math.hypot(e.clientX - box.left - half, e.clientY - box.top - half) / (half * 0.97);
      return shapes.find((s) => r >= s.from && r < s.to)?.id ?? null;
    };

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      redrawRef.current = () => {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the bands
  }, [seed, key]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={className}
      style={{ cursor: activeId === null ? undefined : "pointer" }}
      onPointerMove={(e) => e.pointerType === "mouse" && onActiveChange(bandAt.current(e))}
      onPointerLeave={() => onActiveChange(null)}
      onClick={(e) => {
        const id = bandAt.current(e);
        if (id === null) return;
        // The first tap on a phone names the section, the second opens it
        if (activeRef.current === id) onSelect(id);
        else onActiveChange(id);
      }}
    />
  );
}
