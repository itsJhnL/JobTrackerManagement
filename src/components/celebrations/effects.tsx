"use client";

import { useEffect, useRef } from "react";

import type { CelebrationIntensity, CelebrationStyle } from "@/lib/ui-preferences";

const COLORS = [
  "#6250d6",
  "#1baf7a",
  "#eda100",
  "#2a78d6",
  "#e87ba4",
  "#eb6834",
  "#e34948",
];
/** Total run time; the last 700 ms fade out. */
export const EFFECT_DURATION_MS = 4600;
const INTENSITY: Record<CelebrationIntensity, number> = {
  subtle: 0.5,
  normal: 1,
  festive: 1.7,
};

interface Piece {
  kind: "confetti" | "spark";
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  spin: number;
  spinSpeed: number;
  /** Sparks fade as they age. */
  life: number;
  maxLife: number;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = () => COLORS[Math.floor(Math.random() * COLORS.length)];

/**
 * Confetti falling from the top, fireworks bursting around the upper half and
 * two party-popper bursts from the bottom corners, drawn on one canvas with
 * one animation loop that stops itself. No dependency. Skipped entirely when
 * the device asks for reduced motion. Never intercepts clicks.
 */
export function CelebrationEffects({
  style,
  intensity,
}: {
  style: CelebrationStyle;
  intensity: CelebrationIntensity;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Fewer pieces on small screens keeps phones smooth.
    const scale = INTENSITY[intensity] * Math.min(1, Math.max(0.45, width / 1200));
    const wantConfetti = style !== "fireworks";
    const wantFireworks = style !== "confetti";
    const pieces: Piece[] = [];

    const confetti = (x: number, y: number, vx: number, vy: number): Piece => ({
      kind: "confetti",
      x,
      y,
      vx,
      vy,
      size: rand(6, 11),
      color: pick(),
      spin: rand(0, Math.PI),
      spinSpeed: rand(-0.25, 0.25),
      life: 0,
      maxLife: Infinity,
    });

    const burst = (x: number, y: number) => {
      const color = pick();
      const count = Math.round(42 * scale);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + rand(-0.08, 0.08);
        const speed = rand(2.2, 6.2);
        pieces.push({
          kind: "spark",
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: rand(2.2, 3.8),
          color: Math.random() < 0.75 ? color : pick(),
          spin: 0,
          spinSpeed: 0,
          life: 0,
          maxLife: rand(48, 78),
        });
      }
    };

    // Party poppers: one burst from each bottom corner, aimed inward.
    if (wantConfetti) {
      const n = Math.round(46 * scale);
      for (let i = 0; i < n; i++) {
        pieces.push(confetti(0, height, rand(3, 13), -rand(9, 19)));
        pieces.push(confetti(width, height, -rand(3, 13), -rand(9, 19)));
      }
    }

    const started = performance.now();
    let lastRain = 0;
    let nextBurst = wantFireworks ? 150 : Infinity;
    let frame = 0;

    const tick = (now: number) => {
      const elapsed = now - started;

      // Confetti keeps falling from the top for the first 2.4 s.
      if (wantConfetti && elapsed < 2400 && elapsed - lastRain > 55) {
        lastRain = elapsed;
        const n = Math.max(1, Math.round(5 * scale));
        for (let i = 0; i < n; i++)
          pieces.push(confetti(rand(0, width), -12, rand(-1.4, 1.4), rand(1.5, 4.5)));
      }
      if (elapsed >= nextBurst && elapsed < 3000) {
        burst(rand(width * 0.14, width * 0.86), rand(height * 0.12, height * 0.46));
        nextBurst = elapsed + rand(300, 560) / Math.max(0.6, INTENSITY[intensity]);
      }

      ctx.clearRect(0, 0, width, height);
      const fade = Math.max(0, Math.min(1, (EFFECT_DURATION_MS - elapsed) / 700));
      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        p.life += 1;
        if (p.kind === "confetti") {
          p.vy = Math.min(p.vy + 0.16, 7);
          p.vx = p.vx * 0.985 + Math.sin((p.life + p.size) / 9) * 0.06;
          p.spin += p.spinSpeed;
        } else {
          p.vy += 0.045;
          p.vx *= 0.975;
          p.vy *= 0.975;
        }
        p.x += p.vx;
        p.y += p.vy;
        if (p.y > height + 24 || p.life > p.maxLife) {
          pieces.splice(i, 1);
          continue;
        }
        if (p.kind === "confetti") {
          ctx.globalAlpha = fade;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.spin);
          ctx.fillStyle = p.color;
          // The width breathes with the spin so pieces look like they tumble.
          ctx.fillRect(
            -p.size / 2,
            -p.size / 4,
            p.size * Math.abs(Math.cos(p.spin)) + 1,
            p.size / 2,
          );
          ctx.restore();
        } else {
          ctx.globalAlpha = fade * Math.max(0, 1 - p.life / p.maxLife);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      if (elapsed < EFFECT_DURATION_MS) frame = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, width, height);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [style, intensity]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      data-slot="celebration-effects"
      data-style={style}
      data-intensity={intensity}
      className="pointer-events-none fixed inset-0 z-[60] size-full"
    />
  );
}

/** A short, soft three-note chime. Only called when the user turned sound on. */
export function playCelebrationSound() {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const audio = new Ctx();
    const now = audio.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, i) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.value = frequency;
      const t = now + i * 0.11;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    });
    window.setTimeout(() => void audio.close(), 1500);
  } catch {
    // Audio is a nicety; never let it break the celebration.
  }
}
