/**
 * The StoneWeave world: a night landscape drawn on one 2D canvas.
 *
 * - Thousands of stars sit on parallel lanes (parallel lines in 3D, all converging on one
 *   vanishing point). At rest each star is a dot. Scrolling stretches the dots into soft streaks,
 *   like a camera moving at speed. Rewind flies backwards.
 * - Ground lights sit on the same lanes and switch on when the app "runs".
 * - The scene index (0-6) drives glow, speed, direction and lane spread, see worldByScene.
 *
 * Framework-free on purpose: createStarField() takes a canvas and a function that returns the
 * smoothed scene value (0-6) and gives back destroy(). The React wrapper is star-field.tsx.
 */
import { worldByScene } from "./tokens";

export interface StarFieldOptions {
  canvas: HTMLCanvasElement;
  /** Smoothed stage, 0 to last scene, fractional while moving between scenes. */
  getStage: () => number;
  reducedMotion?: boolean;
}

type P4 = [number, number, number, number];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sstep = (t: number) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Interpolates a per-scene array at a fractional scene value. */
const lerpA = (arr: readonly number[], S: number) => {
  const i = Math.min(arr.length - 2, Math.max(0, Math.floor(S)));
  return lerp(arr[i], arr[i + 1], sstep(clamp(S - i)));
};

/** Small seeded generator: the same sky on every load, and no hydration surprises. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LC = 36, LR = 16, LS = 1.2, LZ = 64, LN = 7; // lane columns, rows, spacing, depth, stars per lane

export function createStarField({ canvas, getStage, reducedMotion = false }: StarFieldOptions) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { destroy() {} };
  const sg: CanvasRenderingContext2D = ctx;
  const R = rng(20260101);
  const pm = reducedMotion ? 0 : 1; // idle wobble and flicker only; scroll-driven motion always runs

  const STARS = Array.from({ length: 110 }, () => ({ x: R(), y: R() * 0.6, r: 0.4 + R() * 1.1, p: R() * 6.3 }));
  const LANES: { x: number; y: number; o: number; b: number }[] = [];
  for (let i = 0; i < LC; i++)
    for (let j = 0; j < LR; j++) LANES.push({ x: (i - (LC - 1) / 2) * LS, y: 1.45 + j * 0.6, o: R() * LZ, b: 0.6 + R() * 0.4 });
  const FAR = Array.from({ length: 520 }, () => ({ x: R(), h: R() * R() * 1.2 - 0.05, d: R(), p: R() * 6.3 }));
  const TOWN = Array.from({ length: 2600 }, () => ({
    x: Math.round(((R() * 2 - 1) * 26) / LS) * LS,
    z: R() * 70,
    h: R() < 0.12 ? 0.3 + R() * 1.5 : 0,
    p: R() * 6.3,
  }));

  let W = 1, H = 1, zc = 0, smPrev = getStage(), lastT = 0, fly = 0, raf = 0, running = true;
  const ptr = { x: 0 };

  const resize = () => {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.width = Math.round(canvas.clientWidth * d);
    H = canvas.height = Math.round(canvas.clientHeight * d);
  };
  const onPointer = (e: PointerEvent) => {
    ptr.x = (e.clientX / window.innerWidth) * 2 - 1;
  };

  function hill(hz: number, k: number, amp: number, base: number, seed: number, fill: string, rim: number, px: number, edge: number) {
    const ys = (x: number) => {
      const u = (x + px) / W, e = edge + (1 - edge) * Math.abs(x / W - 0.5) * 2;
      return hz - base - amp * e * (0.5 + 0.3 * Math.sin(u * 3.1 + seed) + 0.22 * Math.sin(u * 7.3 + seed * 2) + 0.12 * Math.sin(u * 13 + seed * 3));
    };
    sg.beginPath();
    sg.moveTo(0, hz + 2);
    for (let x = 0; x <= W + 8; x += 8) sg.lineTo(x, ys(x));
    sg.lineTo(W, hz + 2);
    sg.closePath();
    sg.fillStyle = fill;
    sg.fill();
    if (rim > 0) {
      sg.save();
      sg.clip();
      sg.beginPath();
      for (let x = 0; x <= W + 8; x += 8) (x ? sg.lineTo(x, ys(x)) : sg.moveTo(x, ys(x)));
      sg.strokeStyle = `rgba(61,123,255,${0.18 * rim})`;
      sg.lineWidth = 7 * k;
      sg.stroke();
      sg.strokeStyle = `rgba(120,165,255,${0.55 * rim})`;
      sg.lineWidth = 1.4 * k;
      sg.stroke();
      sg.restore();
    }
  }

  function draw(t: number) {
    const S = getStage(), k = W / 1280, hz = H * 0.52;
    const gl = lerpA(worldByScene.glow, S), dt = Math.min(0.05, Math.max(0.001, t - lastT));
    lastT = t;

    // The camera flies: steady drift, plus a lunge forward whenever you scroll. Rewind flies backwards.
    const ds = S - smPrev;
    smPrev = S;
    const want = lerpA(worldByScene.speed, S) * lerpA(worldByScene.direction, S) * (reducedMotion ? 0.5 : 1) + clamp((ds / dt) * 22, -90, 90);
    fly += (want - fly) * clamp(dt * 6);
    zc += fly * dt;
    const warp = clamp(Math.abs(fly) / 30), F = H * 0.72;
    const camH = 1.25 + 0.1 * Math.sin(t * 0.2) * pm, camX = Math.sin(t * 0.13) * 0.4 * pm + ptr.x * 0.4 * pm;
    const P = (x: number, y: number, z: number): P4 | null => {
      const dz = z - zc;
      if (dz < 0.5) return null;
      const s = F / dz;
      return [W * 0.5 + (x - camX) * s, hz + (camH - y) * s, s, dz];
    };

    sg.globalCompositeOperation = "source-over";
    sg.setLineDash([]);
    let g: CanvasGradient = sg.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#04050a"); g.addColorStop(0.5, "#070a14"); g.addColorStop(0.66, "#0e1730"); g.addColorStop(0.67, "#070b16"); g.addColorStop(1, "#03050a");
    sg.fillStyle = g;
    sg.fillRect(0, 0, W, H);

    for (const s of STARS) {
      sg.fillStyle = `rgba(220,230,255,${(0.2 + 0.3 * Math.sin(t * 0.8 * pm + s.p)) * (1 - s.y / 0.7)})`;
      sg.fillRect(Math.round(s.x * W), Math.round(s.y * H), Math.max(1, s.r * k), Math.max(1, s.r * k));
    }

    // horizon glow
    sg.save();
    sg.translate(W * 0.5, hz);
    sg.scale(1, 0.32);
    g = sg.createRadialGradient(0, 0, 0, 0, 0, W * 0.62);
    g.addColorStop(0, `rgba(61,123,255,${0.5 * gl})`); g.addColorStop(0.4, `rgba(61,123,255,${0.14 * gl})`); g.addColorStop(1, "rgba(61,123,255,0)");
    sg.fillStyle = g;
    sg.fillRect(-W, -H * 2, W * 2, H * 4);
    sg.restore();

    // hills grow as you travel toward them
    sg.save();
    const hs = 1 + Math.min(S, 6) * 0.035 + ((zc * 0.0006) % 0.2);
    sg.translate(W * 0.5, hz); sg.scale(hs, hs); sg.translate(-W * 0.5, -hz);
    const px = S * 14 * k + t * 2 * pm;
    hill(hz, k, H * 0.2, H * 0.03, 1.3, "#080c18", 0.9 * gl, px * 0.5, 0.25);
    hill(hz, k, H * 0.26, 0, 4.1, "#0b1020", 1.5 * gl, px, 0.05);
    sg.restore();

    // ground
    g = sg.createLinearGradient(0, hz, 0, H);
    g.addColorStop(0, "rgba(9,16,38,.8)"); g.addColorStop(0.12, "rgba(6,10,24,.95)"); g.addColorStop(1, "rgba(3,5,10,.98)");
    sg.fillStyle = g;
    sg.fillRect(0, hz, W, H - hz);
    sg.save();
    sg.translate(W * 0.5, hz);
    sg.scale(1, 0.5);
    g = sg.createRadialGradient(0, 0, 0, 0, 0, W * 0.4);
    g.addColorStop(0, `rgba(61,123,255,${0.28 * gl})`); g.addColorStop(1, "rgba(61,123,255,0)");
    sg.fillStyle = g;
    sg.fillRect(-W, 0, W * 2, H);
    sg.restore();

    // ground lines rush toward you: the clearest sign of travel
    const gz0 = Math.ceil(zc / 3) * 3;
    for (let n = 0; n < 16; n++) {
      const p = P(0, 0, gz0 + n * 3);
      if (!p) continue;
      sg.fillStyle = `rgba(120,165,255,${Math.min(0.12, 0.5 / (p[3] * 0.6 + 1)) * (0.5 + gl * 0.5)})`;
      sg.fillRect(0, Math.round(p[1]), W, 1);
    }

    sg.globalCompositeOperation = "lighter";

    // ground lanes
    for (let n = -8; n <= 8; n++) {
      const a = P(n * LS * 1.5, 0, zc + 0.9), b = P(n * LS * 1.5, 0, zc + 60);
      if (!a || !b) continue;
      sg.strokeStyle = `rgba(110,150,235,${0.05 * (1 - Math.abs(n) / 9) * (0.4 + gl * 0.6)})`;
      sg.lineWidth = 1;
      sg.beginPath(); sg.moveTo(a[0], a[1]); sg.lineTo(b[0], b[1]); sg.stroke();
    }

    // far city: a dense band of tiny lit windows on the horizon
    const la = lerpA(worldByScene.lights, S);
    if (la > 0.02)
      for (const f of FAR) {
        sg.fillStyle = `rgba(190,212,255,${la * (0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.9 * pm + f.p)))})`;
        sg.fillRect(Math.round(f.x * W - S * f.d * 10 * k + W) % W, Math.round(hz - f.h * H * 0.05), k > 0.6 ? 1.4 : 1, 1.4);
      }

    // lights of the finished app, in rows along the lanes
    if (la > 0.01) {
      sg.lineCap = "butt";
      for (const l of TOWN) {
        const dz = mod(l.z - zc, 70) + 0.9, p = P(l.x, 0, zc + dz);
        if (!p) continue;
        const a = la * Math.pow(1 - dz / 71, 1.3) * (0.5 + 0.5 * Math.sin(t * 1.2 * pm + l.p));
        if (a < 0.03) continue;
        const r = Math.max(1.2 * k, Math.min(2.8 * k, p[2] * 0.04 * k));
        if (l.h) {
          const top = P(l.x, l.h, zc + dz);
          if (top) {
            sg.strokeStyle = `rgba(120,170,255,${a * 0.55})`;
            sg.lineWidth = Math.max(1, r * 0.7);
            sg.beginPath(); sg.moveTo(p[0], p[1]); sg.lineTo(top[0], top[1]); sg.stroke();
          }
        }
        sg.fillStyle = `rgba(205,222,255,${Math.min(1, a * 1.2)})`;
        sg.fillRect(Math.round(p[0]), Math.round(p[1]), r, r);
      }
    }

    // star lanes: dots at rest, soft streaks while you scroll
    {
      const sp = lerpA(worldByScene.spread, S), len = 0.012 + warp * warp * 2.4, vx = W * 0.5, vy = hz, NB = 5;
      const bk: number[][] = Array.from({ length: NB }, () => []);
      const dim = 1 / (1 + warp * 0.7), cap = 240 * k;
      for (const l of LANES) {
        const X = l.x * sp, Y = camH + (l.y - camH) * sp;
        for (let q = 0; q < LN; q++) {
          const dz = mod(l.o + q * (LZ / LN) - zc, LZ) + 0.8, s = F / dz, x = vx + (X - camX) * s, y = hz - (Y - camH) * s;
          if (x < -60 || x > W + 60 || y < -60 || y > hz + 4) continue;
          const a = Math.min(1, dz / 4) * Math.pow(1 - dz / (LZ + 1), 1.2) * l.b * dim;
          if (a < 0.03) continue;
          const r = dz / (dz + len);
          let tx = vx + (x - vx) * r, ty = vy + (y - vy) * r;
          const L = Math.hypot(x - tx, y - ty);
          if (L > cap) { tx = x + ((tx - x) * cap) / L; ty = y + ((ty - y) * cap) / L; }
          bk[Math.min(NB - 1, Math.floor(a * NB * 1.25))].push(x, y, tx, ty);
        }
      }
      sg.lineCap = "butt";
      sg.lineWidth = Math.max(1, 1.1 * k);
      bk.forEach((arr, bi) => {
        if (!arr.length) return;
        const al = Math.min(0.7, ((bi + 0.9) / NB) * 0.85);
        sg.strokeStyle = `rgba(190,212,255,${al})`;
        sg.fillStyle = `rgba(215,228,255,${Math.min(0.8, al * 1.2)})`;
        sg.beginPath();
        for (let i = 0; i < arr.length; i += 4) {
          sg.moveTo(arr[i], arr[i + 1]);
          sg.lineTo(arr[i + 2], arr[i + 3]);
          sg.fillRect(Math.round(arr[i]), Math.round(arr[i + 1]), 1.6 * k, 1.6 * k);
        }
        sg.stroke();
      });
    }

    // a faint glow at the vanishing point while moving fast
    if (warp > 0.05) {
      g = sg.createRadialGradient(W * 0.5, hz, 0, W * 0.5, hz, W * 0.45);
      g.addColorStop(0, `rgba(61,123,255,${0.1 * warp})`); g.addColorStop(1, "rgba(61,123,255,0)");
      sg.fillStyle = g;
      sg.fillRect(0, 0, W, H);
    }
    sg.globalCompositeOperation = "source-over";
  }

  const loop = (ms: number) => {
    if (!running) return;
    draw(ms * 0.001);
    raf = requestAnimationFrame(loop);
  };
  const onVisibility = () => {
    if (document.hidden) { running = false; cancelAnimationFrame(raf); }
    else if (!running) { running = true; lastT = 0; raf = requestAnimationFrame(loop); }
  };

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  raf = requestAnimationFrame(loop);

  return {
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
