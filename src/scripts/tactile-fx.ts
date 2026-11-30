import { onPage } from "./lifecycle";

/**
 * Tactile Hardware × Save Point Pixel FX
 *
 * Inspired by sakuga-vfx's "restrained at rest, expressive on action" ethos:
 * a single zero-dependency fixed overlay canvas (idle = 0 CPU) + crisp Web
 * Animations spring pops, tuned to Wynn's Save Point industrial workbench
 * palette (cobalt blue, mint LED, cool titanium, pixel sparks).
 */

type Tone = "cobalt" | "mint" | "spark" | "ink" | "ice";

interface Palette {
  cobalt: string;
  mint: string;
  spark: string;
  ink: string;
  ice: string;
  tagBg: string;
  tagBorder: string;
  tagText: string;
}

interface ParticleBase {
  age: number;
  life: number;
}

interface PixelParticle extends ParticleBase {
  kind: "pixel";
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  drag: number;
  gravity: number;
  color: string;
}

interface WedgeParticle extends ParticleBase {
  kind: "wedge";
  x: number;
  y: number;
  angle: number;
  dist: number;
  speed: number;
  length: number;
  width: number;
  color: string;
}

interface RingParticle extends ParticleBase {
  kind: "ring";
  x: number;
  y: number;
  r0: number;
  r1: number;
  lineWidth: number;
  color: string;
  dashed?: boolean;
}

interface CrescentParticle extends ParticleBase {
  kind: "crescent";
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  spread: number;
  color: string;
}

interface SparkleParticle extends ParticleBase {
  kind: "sparkle";
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
}

interface TagParticle extends ParticleBase {
  kind: "tag";
  x: number;
  y: number;
  text: string;
  accent: string;
  bg: string;
  border: string;
  fg: string;
}

type FxParticle =
  | PixelParticle
  | WedgeParticle
  | RingParticle
  | CrescentParticle
  | SparkleParticle
  | TagParticle;

const MAX_PARTICLES = 180;
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function isReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia(REDUCED_QUERY).matches;
}

function getPalette(): Palette {
  const dark =
    typeof document !== "undefined" &&
    document.documentElement.dataset.theme === "dark";
  if (dark) {
    return {
      cobalt: "#3b82f6",
      mint: "#10e896",
      spark: "#f8fafc",
      ink: "#cbd5e1",
      ice: "#93c5fd",
      tagBg: "rgba(19, 22, 29, 0.94)",
      tagBorder: "rgba(16, 232, 150, 0.55)",
      tagText: "#f3f5f9",
    };
  }
  return {
    cobalt: "#2563eb",
    mint: "#00c982",
    spark: "#ffffff",
    ink: "#1e293b",
    ice: "#60a5fa",
    tagBg: "rgba(17, 19, 24, 0.92)",
    tagBorder: "rgba(0, 201, 130, 0.65)",
    tagText: "#f8fafc",
  };
}

function resolveColor(tone: Tone, palette: Palette): string {
  return palette[tone];
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) * (1 - t) * (1 - t);
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

class TactileCanvas {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private particles: FxParticle[] = [];
  private raf = 0;
  private lastTime = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;

  private ensureCanvas(): CanvasRenderingContext2D | null {
    if (typeof document === "undefined" || isReducedMotion()) return null;
    if (!this.canvas || !this.canvas.isConnected) {
      const existing = document.querySelector<HTMLCanvasElement>(
        "[data-tactile-fx-canvas]",
      );
      if (existing) {
        this.canvas = existing;
      } else {
        const el = document.createElement("canvas");
        el.dataset.tactileFxCanvas = "";
        el.className = "tactile-fx-canvas";
        el.setAttribute("aria-hidden", "true");
        document.documentElement.append(el);
        this.canvas = el;
      }
      this.ctx = this.canvas.getContext("2d");
      this.resize();
    }
    return this.ctx;
  }

  resize() {
    if (!this.canvas || !this.ctx) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * this.dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  clear() {
    this.particles.length = 0;
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }

  push(particle: FxParticle) {
    if (isReducedMotion()) return;
    if (!this.ensureCanvas()) return;
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push(particle);
    if (!this.raf) {
      this.lastTime = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (isReducedMotion() || !this.ctx || !this.canvas?.isConnected) {
      this.clear();
      return;
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    let write = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      this.drawParticle(ctx, p, dt);
      this.particles[write++] = p;
    }
    this.particles.length = write;

    if (this.particles.length > 0) {
      this.raf = requestAnimationFrame(this.tick);
    } else {
      this.raf = 0;
    }
  };

  private drawParticle(
    ctx: CanvasRenderingContext2D,
    p: FxParticle,
    dt: number,
  ) {
    const t = p.age / p.life;

    switch (p.kind) {
      case "pixel": {
        const decay = Math.pow(p.drag, dt * 60);
        p.vx *= decay;
        p.vy = p.vy * decay + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        // Stepped crisp pixel shrink instead of blurry fade
        const step = t < 0.45 ? 1 : t < 0.78 ? 0.68 : 0.42;
        const size = Math.max(1.5, Math.round(p.size * step));
        const alpha = t < 0.7 ? 1 : Math.max(0, (1 - t) / 0.3);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(
          Math.round(p.x - size * 0.5),
          Math.round(p.y - size * 0.5),
          size,
          size,
        );
        ctx.restore();
        break;
      }

      case "wedge": {
        const ease = easeOutCubic(t);
        const travel = p.dist + p.speed * ease;
        const len = p.length * (1 - t * 0.68);
        const halfW = p.width * 0.5 * (1 - t);
        const alpha = t < 0.25 ? 1 : Math.max(0, 1 - (t - 0.25) / 0.75);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(travel + len, 0);
        ctx.lineTo(travel, -halfW);
        ctx.lineTo(travel + len * 0.28, 0);
        ctx.lineTo(travel, halfW);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }

      case "ring": {
        const ease = easeOutCubic(t);
        const radius = p.r0 + (p.r1 - p.r0) * ease;
        const alpha = Math.max(0, (1 - t) * (1 - t * 0.35));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(0.75, p.lineWidth * (1 - t * 0.65));
        if (p.dashed) {
          ctx.setLineDash([4, 4]);
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        break;
      }

      case "crescent": {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.88, dt * 60);
        p.vy *= Math.pow(0.88, dt * 60);
        const alpha = Math.max(0, 1 - t);
        const spread = p.spread * (1 - t * 0.35);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, 2.4 * (1 - t * 0.7));
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, p.angle - spread, p.angle + spread);
        ctx.stroke();
        ctx.restore();
        break;
      }

      case "sparkle": {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.9, dt * 60);
        p.vy *= Math.pow(0.9, dt * 60);
        const scale =
          t < 0.35
            ? easeOutBack(t / 0.35)
            : Math.max(0, 1 - (t - 0.35) / 0.65);
        const arm = Math.max(1, Math.round(p.size * scale));
        const thick = arm >= 4 ? 2 : 1;
        const cx = Math.round(p.x);
        const cy = Math.round(p.y);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t * 0.85);
        ctx.fillStyle = p.color;
        ctx.fillRect(cx - arm, cy - Math.floor(thick / 2), arm * 2 + 1, thick);
        ctx.fillRect(cx - Math.floor(thick / 2), cy - arm, thick, arm * 2 + 1);
        ctx.restore();
        break;
      }

      case "tag": {
        const rise = easeOutCubic(Math.min(1, t * 1.45)) * 18;
        const scale =
          t < 0.22
            ? 0.72 + 0.28 * easeOutBack(t / 0.22)
            : t > 0.78
              ? 1 - ((t - 0.78) / 0.22) * 0.14
              : 1;
        const alpha =
          t < 0.12
            ? t / 0.12
            : t > 0.74
              ? Math.max(0, (1 - t) / 0.26)
              : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(Math.round(p.x), Math.round(p.y - rise));
        ctx.scale(scale, scale);
        ctx.font =
          '600 10px "JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace';
        const metrics = ctx.measureText(p.text);
        const padX = 7;
        const boxW = Math.ceil(metrics.width + padX * 2 + 7);
        const boxH = 20;
        const left = Math.round(-boxW / 2);
        const top = Math.round(-boxH / 2);

        // Crisp chamfered pixel-hardware micro badge
        ctx.fillStyle = p.bg;
        ctx.fillRect(left, top, boxW, boxH);
        ctx.strokeStyle = p.border;
        ctx.lineWidth = 1;
        ctx.strokeRect(left + 0.5, top + 0.5, boxW - 1, boxH - 1);

        // Tiny glowing pixel LED on left
        ctx.fillStyle = p.accent;
        ctx.fillRect(left + 5, top + 8, 4, 4);

        ctx.fillStyle = p.fg;
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        ctx.fillText(p.text, left + 12, 0.5);
        ctx.restore();
        break;
      }
    }
  }
}

const fx = new TactileCanvas();

/* --------------------------------------------------------------------------
 * Composed Signature Effects (Direction B: Hardware × Save Point Pixel)
 * -------------------------------------------------------------------------- */

function springPop(
  el: Element | null,
  keyframes: Keyframe[],
  duration = 260,
): void {
  if (!el || isReducedMotion() || typeof el.animate !== "function") return;
  try {
    el.animate(keyframes, {
      duration,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      composite: "add",
    });
  } catch {
    // Fallback for browsers without composite: 'add' support
    try {
      el.animate(keyframes, {
        duration,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
    } catch {}
  }
}

function flashClass(el: Element | null, className: string, ms = 220): void {
  if (!el || isReducedMotion()) return;
  el.classList.remove(className);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(className);
  window.setTimeout(() => el.classList.remove(className), ms);
}

/** Pixel spark burst with directional control */
export function emitPixelBurst(
  x: number,
  y: number,
  options: {
    count?: number;
    tones?: Tone[];
    speedMin?: number;
    speedMax?: number;
    sizeMin?: number;
    sizeMax?: number;
    angleStart?: number;
    angleSpan?: number;
    gravity?: number;
    life?: number;
  } = {},
) {
  if (isReducedMotion()) return;
  const palette = getPalette();
  const {
    count = 7,
    tones = ["cobalt", "mint", "spark"],
    speedMin = 55,
    speedMax = 145,
    sizeMin = 2.5,
    sizeMax = 4.5,
    angleStart = 0,
    angleSpan = Math.PI * 2,
    gravity = 120,
    life = 0.42,
  } = options;

  for (let i = 0; i < count; i++) {
    const angle =
      angleStart +
      (angleSpan === Math.PI * 2
        ? (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45
        : Math.random() * angleSpan);
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    const tone = tones[i % tones.length];
    fx.push({
      kind: "pixel",
      x: x + (Math.random() - 0.5) * 4,
      y: y + (Math.random() - 0.5) * 4,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      drag: 0.9,
      gravity,
      color: resolveColor(tone, palette),
      age: 0,
      life: life * (0.78 + Math.random() * 0.35),
    });
  }
}

/** Sharp sakuga-style geometric impact wedges */
export function emitWedges(
  x: number,
  y: number,
  options: {
    count?: number;
    angleStart?: number;
    angleSpan?: number;
    dist?: number;
    speed?: number;
    length?: number;
    width?: number;
    tone?: Tone;
    life?: number;
  } = {},
) {
  if (isReducedMotion()) return;
  const palette = getPalette();
  const {
    count = 3,
    angleStart = -Math.PI * 0.75,
    angleSpan = Math.PI * 0.5,
    dist = 8,
    speed = 24,
    length = 11,
    width = 3.5,
    tone = "cobalt",
    life = 0.24,
  } = options;
  const color = resolveColor(tone, palette);

  for (let i = 0; i < count; i++) {
    const frac = count === 1 ? 0.5 : i / (count - 1);
    const angle = angleStart + angleSpan * frac + (Math.random() - 0.5) * 0.12;
    fx.push({
      kind: "wedge",
      x,
      y,
      angle,
      dist,
      speed: speed * (0.85 + Math.random() * 0.3),
      length: length * (0.85 + Math.random() * 0.25),
      width,
      color,
      age: 0,
      life,
    });
  }
}

export function emitRing(
  x: number,
  y: number,
  r0: number,
  r1: number,
  tone: Tone = "mint",
  opts: { lineWidth?: number; life?: number; dashed?: boolean } = {},
) {
  if (isReducedMotion()) return;
  const palette = getPalette();
  fx.push({
    kind: "ring",
    x,
    y,
    r0,
    r1,
    lineWidth: opts.lineWidth ?? 1.8,
    color: resolveColor(tone, palette),
    dashed: opts.dashed,
    age: 0,
    life: opts.life ?? 0.44,
  });
}

export function emitSparkles(
  x: number,
  y: number,
  count = 4,
  tones: Tone[] = ["mint", "cobalt", "spark"],
  spread = 22,
) {
  if (isReducedMotion()) return;
  const palette = getPalette();
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.7;
    const dist = 6 + Math.random() * spread;
    const speed = 28 + Math.random() * 44;
    fx.push({
      kind: "sparkle",
      x: x + Math.cos(angle) * dist * 0.45,
      y: y + Math.sin(angle) * dist * 0.45,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 12,
      size: 3.2 + Math.random() * 2.2,
      color: resolveColor(tones[i % tones.length], palette),
      age: 0,
      life: 0.42 + Math.random() * 0.16,
    });
  }
}

export function emitMicroTag(
  x: number,
  y: number,
  text: string,
  tone: "mint" | "cobalt" = "mint",
) {
  if (isReducedMotion()) return;
  const palette = getPalette();
  const accent = resolveColor(tone, palette);
  fx.push({
    kind: "tag",
    x,
    y,
    text,
    accent,
    bg: palette.tagBg,
    border:
      tone === "mint"
        ? palette.tagBorder
        : "rgba(59, 130, 246, 0.58)",
    fg: palette.tagText,
    age: 0,
    life: 0.86,
  });
}

/* --------------------------------------------------------------------------
 * Component-Specific Effects
 * -------------------------------------------------------------------------- */

/** 1. Theme Pill Switch & Inner Nav Rocker */
function triggerThemeSwitchFx(btn: HTMLElement, nextTheme: "light" | "dark") {
  if (isReducedMotion()) return;
  const rect = btn.getBoundingClientRect();
  const isDark = nextTheme === "dark";

  // Slam impact point at the destination side of the switch
  const impactX = isDark ? rect.right - 14 : rect.left + 14;
  const impactY = rect.top + rect.height * 0.5;

  // Physical recoil on the switch shell + stretch smear on the thumb
  flashClass(btn, isDark ? "is-fx-slam-dark" : "is-fx-slam-light", 320);

  if (isDark) {
    // Switching to dark: ice-blue crescent + right-aimed wedges + pixel stars
    emitWedges(impactX, impactY, {
      count: 3,
      angleStart: -0.7,
      angleSpan: 1.4,
      dist: 6,
      speed: 24,
      length: 10,
      width: 3.2,
      tone: "ice",
      life: 0.24,
    });
    emitPixelBurst(impactX, impactY, {
      count: 6,
      tones: ["ice", "cobalt", "spark"],
      speedMin: 48,
      speedMax: 120,
      sizeMin: 2,
      sizeMax: 3.5,
      angleStart: -1.1,
      angleSpan: 2.2,
      gravity: 60,
      life: 0.42,
    });
    fx.push({
      kind: "crescent",
      x: impactX + 4,
      y: impactY,
      vx: 36,
      vy: 0,
      radius: 13,
      angle: 0,
      spread: 0.72,
      color: getPalette().ice,
      age: 0,
      life: 0.24,
    });
  } else {
    // Switching to light: crisp cobalt/white radial studio-lamp burst
    emitWedges(impactX, impactY, {
      count: 4,
      angleStart: Math.PI - 0.95,
      angleSpan: 1.9,
      dist: 6,
      speed: 26,
      length: 11,
      width: 3.4,
      tone: "cobalt",
      life: 0.25,
    });
    emitPixelBurst(impactX, impactY, {
      count: 7,
      tones: ["cobalt", "mint", "spark"],
      speedMin: 52,
      speedMax: 130,
      sizeMin: 2,
      sizeMax: 3.5,
      angleStart: Math.PI - 1.2,
      angleSpan: 2.4,
      gravity: 75,
      life: 0.4,
    });
    emitRing(impactX, impactY, 8, 30, "cobalt", { lineWidth: 1.5, life: 0.34 });
  }
}

/** 2. Mechanical Search Input Caret Dust & Keycap Impact */
let measureCtx: CanvasRenderingContext2D | null = null;
function estimateCaretPos(input: HTMLInputElement): { x: number; y: number } {
  const rect = input.getBoundingClientRect();
  const y = rect.top + rect.height * 0.56;
  try {
    if (!measureCtx) {
      const c = document.createElement("canvas");
      measureCtx = c.getContext("2d");
    }
    if (measureCtx) {
      const cs = getComputedStyle(input);
      measureCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const pos = input.selectionStart ?? input.value.length;
      const textWidth = measureCtx.measureText(input.value.slice(0, pos)).width;
      const padLeft = parseFloat(cs.paddingLeft) || 4;
      const rawX = rect.left + padLeft + textWidth - input.scrollLeft;
      const x = Math.min(rect.right - 8, Math.max(rect.left + 8, rawX));
      return { x, y };
    }
  } catch {}
  return { x: rect.left + Math.min(rect.width - 12, 24), y };
}

function triggerSearchDust(input: HTMLInputElement) {
  if (isReducedMotion()) return;
  const { x, y } = estimateCaretPos(input);
  emitPixelBurst(x, y, {
    count: 3,
    tones: ["cobalt", "ice", "mint"],
    speedMin: 28,
    speedMax: 78,
    sizeMin: 2,
    sizeMax: 3,
    angleStart: -Math.PI * 0.92,
    angleSpan: Math.PI * 0.84,
    gravity: 165,
    life: 0.32,
  });
}

const keycapLastHit = new WeakMap<Element, number>();

export function triggerKeycapImpact(
  el: HTMLElement | null,
  strong = false,
): void {
  if (!el || isReducedMotion()) return;
  const now = performance.now();
  if (now - (keycapLastHit.get(el) ?? 0) < 90) return;
  keycapLastHit.set(el, now);
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;

  flashClass(el, "is-fx-flash", 220);
  springPop(
    el,
    [
      { transform: "scale(1, 1)" },
      { transform: "scale(1.12, 0.84) translateY(2px)", offset: 0.25 },
      { transform: "scale(0.96, 1.07) translateY(-1px)", offset: 0.65 },
      { transform: "scale(1, 1)" },
    ],
    240,
  );

  if (strong) {
    emitWedges(cx, cy, {
      count: 4,
      angleStart: -Math.PI * 0.85,
      angleSpan: Math.PI * 0.7,
      dist: 14,
      speed: 24,
      length: 11,
      width: 3.4,
      tone: "mint",
      life: 0.24,
    });
    emitPixelBurst(cx, cy, {
      count: 6,
      tones: ["mint", "cobalt", "spark"],
      speedMin: 60,
      speedMax: 138,
      sizeMin: 2.5,
      sizeMax: 4,
      life: 0.38,
    });
  } else {
    emitPixelBurst(cx, rect.top + 4, {
      count: 4,
      tones: ["ice", "cobalt"],
      speedMin: 36,
      speedMax: 85,
      sizeMin: 2,
      sizeMax: 3,
      angleStart: -Math.PI * 0.9,
      angleSpan: Math.PI * 0.8,
      gravity: 120,
      life: 0.3,
    });
  }
}

/** 3. Mini-CD Player Effects */
function triggerMusicPlayFx(player: HTMLElement, btn: HTMLElement) {
  if (isReducedMotion()) return;
  // Read state on next microtask after music-player.ts toggles playback
  queueMicrotask(() => {
    const isNowPlaying =
      document.documentElement.dataset.musicPlaying === "true" ||
      btn.dataset.playing === "true";
    const disc = player.querySelector<HTMLElement>(".cd-disc");
    const bay = player.querySelector<HTMLElement>(".cd-bay");
    const btnRect = btn.getBoundingClientRect();
    const bx = btnRect.left + btnRect.width * 0.5;
    const by = btnRect.top + btnRect.height * 0.5;

    springPop(
      btn,
      [
        { transform: "scale(1, 1)" },
        { transform: "scale(1.16, 0.84)", offset: 0.26 },
        { transform: "scale(0.93, 1.09)", offset: 0.62 },
        { transform: "scale(1, 1)" },
      ],
      260,
    );

    if (isNowPlaying && disc) {
      const dr = disc.getBoundingClientRect();
      const dx = dr.left + dr.width * 0.5;
      const dy = dr.top + dr.height * 0.5;
      const baseR = dr.width * 0.5;

      flashClass(bay, "is-fx-kick", 260);
      emitRing(dx, dy, baseR * 0.88, baseR + 28, "mint", {
        lineWidth: 2,
        life: 0.48,
      });
      emitRing(dx, dy, baseR * 0.96, baseR + 18, "cobalt", {
        lineWidth: 1.2,
        life: 0.38,
        dashed: true,
      });
      emitPixelBurst(dx, dy, {
        count: 7,
        tones: ["mint", "cobalt", "spark"],
        speedMin: 55,
        speedMax: 125,
        sizeMin: 2,
        sizeMax: 3.5,
        gravity: 40,
        life: 0.44,
      });
    } else {
      emitPixelBurst(bx, by, {
        count: 4,
        tones: ["cobalt", "ink"],
        speedMin: 35,
        speedMax: 80,
        sizeMin: 2,
        sizeMax: 3,
        gravity: 60,
        life: 0.3,
      });
    }
  });
}

function triggerMusicStepFx(
  player: HTMLElement,
  btn: HTMLElement,
  dir: -1 | 1,
) {
  if (isReducedMotion()) return;
  const bay = player.querySelector<HTMLElement>(".cd-bay");
  const disc = player.querySelector<HTMLElement>(".cd-disc");
  springPop(
    btn,
    [
      { transform: "scale(1)" },
      { transform: `translateX(${dir * 2.5}px) scale(0.9, 1.08)`, offset: 0.35 },
      { transform: "scale(1)" },
    ],
    200,
  );
  if (bay) {
    flashClass(bay, dir > 0 ? "is-fx-step-next" : "is-fx-step-prev", 240);
  }
  if (disc) {
    const dr = disc.getBoundingClientRect();
    const dx = dr.left + dr.width * 0.5;
    const dy = dr.top + dr.height * 0.5;
    fx.push({
      kind: "crescent",
      x: dx,
      y: dy,
      vx: dir * 48,
      vy: 0,
      radius: dr.width * 0.42,
      angle: dir > 0 ? 0 : Math.PI,
      spread: 0.78,
      color: getPalette().cobalt,
      age: 0,
      life: 0.24,
    });
    emitPixelBurst(dx + dir * dr.width * 0.35, dy, {
      count: 4,
      tones: ["cobalt", "mint", "spark"],
      speedMin: 40,
      speedMax: 100,
      sizeMin: 2,
      sizeMax: 3,
      angleStart: dir > 0 ? -0.75 : Math.PI - 0.75,
      angleSpan: 1.5,
      gravity: 50,
      life: 0.34,
    });
  }
}

/** 4. Slider Trail & Release Crescent (Seek & Volume) */
const sliderState = new WeakMap<
  HTMLInputElement,
  { lastVal: number; lastEmit: number; lastDir: number }
>();

function getSliderThumbPos(input: HTMLInputElement): { x: number; y: number } {
  const rect = input.getBoundingClientRect();
  const min = parseFloat(input.min || "0");
  const max = parseFloat(input.max || "100");
  const val = parseFloat(input.value || "0");
  const ratio = max > min ? Math.min(1, Math.max(0, (val - min) / (max - min))) : 0;
  const pad = 7;
  return {
    x: rect.left + pad + ratio * Math.max(0, rect.width - pad * 2),
    y: rect.top + rect.height * 0.5,
  };
}

function handleSliderInput(input: HTMLInputElement) {
  if (isReducedMotion() || input.disabled) return;
  const now = performance.now();
  const val = parseFloat(input.value || "0");
  const prev = sliderState.get(input) ?? { lastVal: val, lastEmit: 0, lastDir: 1 };
  const delta = val - prev.lastVal;
  const dir = delta === 0 ? prev.lastDir : delta > 0 ? 1 : -1;
  const tone: Tone = input.matches("[data-volume]") ? "mint" : "cobalt";

  if (now - prev.lastEmit > 42 && Math.abs(delta) > 0) {
    const { x, y } = getSliderThumbPos(input);
    emitPixelBurst(x - dir * 4, y, {
      count: 2,
      tones: [tone, "spark"],
      speedMin: 22,
      speedMax: 60,
      sizeMin: 2,
      sizeMax: 3,
      angleStart: dir > 0 ? Math.PI - 0.7 : -0.7,
      angleSpan: 1.4,
      gravity: 70,
      life: 0.28,
    });
    prev.lastEmit = now;
  }
  prev.lastVal = val;
  prev.lastDir = dir;
  sliderState.set(input, prev);
}

const sliderLastRelease = new WeakMap<HTMLInputElement, number>();

function handleSliderRelease(input: HTMLInputElement) {
  if (isReducedMotion() || input.disabled) return;
  const now = performance.now();
  if (now - (sliderLastRelease.get(input) ?? 0) < 90) return;
  sliderLastRelease.set(input, now);
  const prev = sliderState.get(input);
  const dir = prev?.lastDir ?? 1;
  const { x, y } = getSliderThumbPos(input);
  const tone: Tone = input.matches("[data-volume]") ? "mint" : "cobalt";
  fx.push({
    kind: "crescent",
    x: x + dir * 4,
    y,
    vx: dir * 56,
    vy: 0,
    radius: 7,
    angle: dir > 0 ? 0 : Math.PI,
    spread: 0.82,
    color: resolveColor(tone, getPalette()),
    age: 0,
    life: 0.22,
  });
}

/** 5. Pixel Black-Cat Acrylic Pin */
const ABOUT_CAT_TAGS = ["SAVE POINT", "SAVED", "★", "WYNN"];
let aboutCatIndex = 0;

function triggerCatPinSparkle(pin: HTMLElement, mode: "hover" | "tap" | "about") {
  if (isReducedMotion()) return;
  const rect = pin.getBoundingClientRect();
  if (mode === "hover") {
    emitSparkles(rect.right - 8, rect.top + 8, 2, ["spark", "mint"], 10);
    return;
  }

  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  flashClass(pin, "is-fx-bounce", 340);
  emitSparkles(cx, cy, mode === "about" ? 5 : 4, ["mint", "cobalt", "spark"], 34);
  emitPixelBurst(cx, cy, {
    count: mode === "about" ? 8 : 6,
    tones: ["mint", "cobalt", "spark"],
    speedMin: 55,
    speedMax: 135,
    sizeMin: 2.5,
    sizeMax: 4,
    gravity: 95,
    life: 0.44,
  });

  if (mode === "about") {
    const label = ABOUT_CAT_TAGS[aboutCatIndex % ABOUT_CAT_TAGS.length];
    aboutCatIndex++;
    emitMicroTag(cx, rect.top - 4, label, aboutCatIndex % 2 === 1 ? "mint" : "cobalt");
  }
}

/** 6. Code Copy Confirmation */
function triggerCopyCodeFx(btn: HTMLElement) {
  if (isReducedMotion()) return;
  const rect = btn.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;

  flashClass(btn, "is-copied", 1800);
  springPop(
    btn,
    [
      { transform: "scale(1, 1)" },
      { transform: "scale(1.12, 0.86)", offset: 0.28 },
      { transform: "scale(0.96, 1.06)", offset: 0.65 },
      { transform: "scale(1, 1)" },
    ],
    250,
  );
  emitWedges(cx, cy, {
    count: 4,
    angleStart: -Math.PI * 0.9,
    angleSpan: Math.PI * 0.8,
    dist: 16,
    speed: 22,
    length: 10,
    width: 3,
    tone: "mint",
    life: 0.25,
  });
  emitPixelBurst(cx, cy, {
    count: 6,
    tones: ["mint", "spark", "cobalt"],
    speedMin: 52,
    speedMax: 120,
    sizeMin: 2,
    sizeMax: 3.5,
    gravity: 110,
    life: 0.4,
  });
  emitMicroTag(cx, rect.top - 6, "COPIED", "mint");
}

/** 7. Save Point Reading Completion Pulse */
function triggerSavePointComplete(dot: HTMLElement | null) {
  if (isReducedMotion()) return;
  if (dot) {
    dot.classList.add("is-saved");
    const rect = dot.getBoundingClientRect();
    const inView = rect.top >= 0 && rect.bottom <= window.innerHeight;
    if (inView) {
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      emitRing(cx, cy, 4, 32, "mint", { lineWidth: 1.8, life: 0.55 });
      emitRing(cx, cy, 8, 22, "cobalt", {
        lineWidth: 1.1,
        life: 0.42,
        dashed: true,
      });
      emitSparkles(cx, cy, 4, ["mint", "spark", "cobalt"], 20);
      emitMicroTag(cx, cy - 12, "SAVED", "mint");
      return;
    }
  }
  // Fallback pulse at top-right tip of the reading progress bar
  const x = Math.max(40, window.innerWidth - 28);
  emitPixelBurst(x, 6, {
    count: 6,
    tones: ["mint", "cobalt", "spark"],
    speedMin: 45,
    speedMax: 110,
    sizeMin: 2,
    sizeMax: 3.5,
    angleStart: Math.PI * 0.45,
    angleSpan: Math.PI * 0.55,
    gravity: 140,
    life: 0.42,
  });
  emitMicroTag(x - 16, 26, "SAVED", "mint");
}

/* --------------------------------------------------------------------------
 * Global One-Time Delegation & Page Lifecycle Wiring
 * -------------------------------------------------------------------------- */

declare global {
  interface Window {
    __tactileFxInit?: boolean;
  }
}

export function initTactileFx() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__tactileFxInit) return;
  window.__tactileFxInit = true;

  window.addEventListener("resize", () => fx.resize(), { passive: true });

  const reducedMedia = matchMedia(REDUCED_QUERY);
  reducedMedia.addEventListener("change", () => {
    if (reducedMedia.matches) fx.clear();
  });

  // Global delegated click effects (survives Astro ClientRouter & persistent player)
  document.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target || isReducedMotion()) return;

    // 1. Theme pill switch / inner nav rocker
    const rocker = target.closest<HTMLElement>("[data-theme-rocker]");
    if (rocker) {
      // ThemeToggle's listener updates dataset.theme synchronously or right after;
      // defer a microtask so we read the exact settled target theme.
      queueMicrotask(() => {
        const settled =
          document.documentElement.dataset.theme === "dark" ? "dark" : "light";
        triggerThemeSwitchFx(rocker, settled);
      });
      return;
    }

    // 2. Mini-CD player controls
    const player = target.closest<HTMLElement>("[data-music-player]");
    if (player) {
      const playBtn = target.closest<HTMLButtonElement>("[data-play]");
      if (playBtn && !playBtn.disabled) {
        triggerMusicPlayFx(player, playBtn);
        return;
      }
      const prevBtn = target.closest<HTMLButtonElement>("[data-prev]");
      if (prevBtn && !prevBtn.disabled) {
        triggerMusicStepFx(player, prevBtn, -1);
        return;
      }
      const nextBtn = target.closest<HTMLButtonElement>("[data-next]");
      if (nextBtn && !nextBtn.disabled) {
        triggerMusicStepFx(player, nextBtn, 1);
        return;
      }
      const expandBtn = target.closest<HTMLButtonElement>("[data-expand]");
      if (expandBtn) {
        const rect = expandBtn.getBoundingClientRect();
        springPop(
          expandBtn,
          [
            { transform: "scale(1)" },
            { transform: "scale(1.14, 0.86)", offset: 0.35 },
            { transform: "scale(1)" },
          ],
          200,
        );
        emitPixelBurst(
          rect.left + rect.width * 0.5,
          rect.top + rect.height * 0.5,
          {
            count: 4,
            tones: ["cobalt", "spark"],
            speedMin: 30,
            speedMax: 72,
            sizeMin: 2,
            sizeMax: 3,
            gravity: 60,
            life: 0.28,
          },
        );
        return;
      }
    }

    // 3. Search enter keycap button
    const enterKey = target.closest<HTMLElement>('[data-keycap="enter"]');
    if (enterKey) {
      triggerKeycapImpact(enterKey, true);
      return;
    }

    // 4. Copy code button on reading sheets
    const copyBtn = target.closest<HTMLElement>(".copy-code");
    if (copyBtn) {
      triggerCopyCodeFx(copyBtn);
      return;
    }

    // 5. About page static cat pin (playful non-navigating Save Point badge)
    const staticCat = target.closest<HTMLElement>(".cat-pin--static");
    if (staticCat) {
      triggerCatPinSparkle(staticCat, "about");
      return;
    }
  });

  // Pointerdown for immediate tactile response on navigating elements
  document.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || isReducedMotion()) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const homeCat = target.closest<HTMLElement>("[data-cat-pin]");
    if (homeCat) {
      triggerCatPinSparkle(homeCat, "tap");
      return;
    }

    const specimen = target.closest<HTMLElement>(".specimen-card");
    if (specimen) {
      const led = specimen.querySelector<HTMLElement>(".specimen-led");
      const status = specimen.dataset.status;
      const tone: Tone = status === "shipped" ? "cobalt" : "mint";
      const anchor = led ? led.getBoundingClientRect() : null;
      const x = anchor ? anchor.left + anchor.width * 0.5 : event.clientX;
      const y = anchor ? anchor.top + anchor.height * 0.5 : event.clientY;
      emitPixelBurst(x, y, {
        count: 5,
        tones: [tone, "spark"],
        speedMin: 40,
        speedMax: 95,
        sizeMin: 2,
        sizeMax: 3,
        gravity: 75,
        life: 0.34,
      });
      return;
    }

    const folderCard = target.closest<HTMLElement>(".folder-card");
    if (folderCard) {
      emitPixelBurst(event.clientX, event.clientY, {
        count: 4,
        tones: ["cobalt", "ice"],
        speedMin: 35,
        speedMax: 85,
        sizeMin: 2,
        sizeMax: 3,
        gravity: 80,
        life: 0.3,
      });
    }
  });

  // Typing pixel dust & slider drag trail
  document.addEventListener("input", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target || isReducedMotion()) return;
    if (target instanceof HTMLInputElement) {
      if (target.matches("[data-wb-search-input]")) {
        triggerSearchDust(target);
      } else if (target.matches("[data-seek], [data-volume]")) {
        handleSliderInput(target);
      }
    }
  });

  document.addEventListener("pointerup", (event) => {
    const target = event.target as HTMLElement | null;
    if (
      target instanceof HTMLInputElement &&
      target.matches("[data-seek], [data-volume]")
    ) {
      handleSliderRelease(target);
    }
  });

  document.addEventListener("change", (event) => {
    const target = event.target as HTMLElement | null;
    if (
      target instanceof HTMLInputElement &&
      target.matches("[data-seek], [data-volume]")
    ) {
      handleSliderRelease(target);
    }
  });

  // Custom event hook for keyboard shortcuts (Cmd/Ctrl+K, /, Enter)
  document.addEventListener("wb:keycap", (event) => {
    const detail = (event as CustomEvent<{ key: string; strong?: boolean }>)
      .detail;
    if (!detail) return;
    const el = document.querySelector<HTMLElement>(
      `[data-keycap="${detail.key}"]`,
    );
    triggerKeycapImpact(el, Boolean(detail.strong));
  });

  // Page-scoped wiring via onPage (auto-cleaned on Astro swap)
  onPage((signal) => {
    // 1. Subtle studio glint when hovering homepage cat pin
    const homeCat = document.querySelector<HTMLElement>("[data-cat-pin]");
    if (homeCat) {
      homeCat.addEventListener(
        "pointerenter",
        () => triggerCatPinSparkle(homeCat, "hover"),
        { signal },
      );
    }

    // 2. Make about page static cat pin keyboard-accessible for the easter egg
    const staticCat = document.querySelector<HTMLElement>(".cat-pin--static");
    if (staticCat) {
      staticCat.setAttribute("tabindex", "0");
      staticCat.setAttribute("role", "button");
      staticCat.setAttribute("aria-label", "点击像素黑猫徽章触发 Save Point 彩蛋");
      staticCat.addEventListener(
        "keydown",
        (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            triggerCatPinSparkle(staticCat, "about");
          }
        },
        { signal },
      );
    }

    // 3. Reading completion Save Point pulse (once per article visit)
    const article = document.querySelector<HTMLElement>("[data-reading-article]");
    const prose = article?.querySelector<HTMLElement>(".prose");
    const dot = article?.querySelector<HTMLElement>(".sheet-divider-dot");
    if (article && prose) {
      let savedTriggered = false;
      let queued = false;
      const checkComplete = () => {
        queued = false;
        if (signal.aborted || savedTriggered) return;
        const rect = prose.getBoundingClientRect();
        // Only trigger after real scrolling on articles taller than half a viewport
        if (rect.height < window.innerHeight * 0.45) return;
        const total = Math.max(1, rect.height - window.innerHeight + 140);
        const progress = (140 - rect.top) / total;
        if (progress >= 0.985 && window.scrollY > 80) {
          savedTriggered = true;
          triggerSavePointComplete(dot ?? null);
        }
      };
      window.addEventListener(
        "scroll",
        () => {
          if (!queued && !savedTriggered) {
            queued = true;
            requestAnimationFrame(checkComplete);
          }
        },
        { passive: true, signal },
      );
    }
  });
}

initTactileFx();
