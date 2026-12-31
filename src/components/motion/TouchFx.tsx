import { useEffect, useRef } from 'react';
import { playTouch } from '../client/sound';

/**
 * The page answers the pointer (#124, shared with the other journeys in #132): the falling code from the page margins trails behind
 * the mouse, a click bursts and rings, and hovering or pressing anything clickable plays a
 * soft note (the journey's sound button mutes it). Decorative: it never takes a click, and
 * "reduce motion" turns the drawing off.
 *
 * `blaze` (the training section, #124) swaps the trailing code for an orange flame that drags
 * behind the cursor: its head eases toward the pointer, so the tail stretches and lags, then fades.
 * Clicks keep their burst and ring.
 */
const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ0123456789';
const COLORS = ['#ffd99b', '#ffb56c', '#f7894c', '#7cb8ff'];
const EMBERS = ['#ffd99b', '#ffb56c', '#ff9c54', '#f7894c'];
const CLICKABLE = 'a, button, [role="button"], input, select, summary, label';
const CARDS = '.bento-card, .t-card';
const MAX = 140;
const BLAZE_LIFE = 0.6; // seconds a point of the flame stays lit
const BLAZE_LAG = 9; // how fast the flame's head catches up with the pointer; lower drags longer

interface Bit { x: number; y: number; vx: number; vy: number; age: number; life: number; char: string; color: string; dot?: boolean }
interface Ring { x: number; y: number; age: number }
interface Flame { x: number; y: number; age: number }

export default function TouchFx({ blaze = false }: { blaze?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let bits: Bit[] = [];
    let rings: Ring[] = [];
    let flame: Flame[] = [];
    let head = { x: 0, y: 0 };
    let pointer = { x: 0, y: 0 };
    let frame = 0;
    let last = 0;
    let from = { x: 0, y: 0 };
    let hovered: Element | null = null;
    let lastNote = 0;

    const size = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * scale;
      canvas.height = window.innerHeight * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    };

    const draw = (now: number) => {
      // The first frame's timestamp can be a hair before `wake`; a negative step would break the ring.
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
      last = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.font = '14px ui-monospace, Menlo, monospace';
      bits = bits.filter((b) => (b.age += dt) < b.life);
      for (const b of bits) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += 90 * dt;
        // Embers are fainter and smaller than the code glyphs they replace on training pages.
        ctx.globalAlpha = (b.dot ? 0.4 : 0.85) * (1 - b.age / b.life);
        ctx.fillStyle = b.color;
        if (b.dot) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, 1 + 1.5 * (1 - b.age / b.life), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillText(b.char, b.x, b.y);
        }
      }
      if (blaze) {
        // The head eases toward the pointer, so the tail drags behind it and lags.
        const follow = 1 - Math.exp(-BLAZE_LAG * dt);
        head = { x: head.x + (pointer.x - head.x) * follow, y: head.y + (pointer.y - head.y) * follow };
        const tip = flame[flame.length - 1];
        if (!tip || Math.hypot(head.x - tip.x, head.y - tip.y) > 1.5) flame.push({ x: head.x, y: head.y, age: 0 });
        flame = flame.filter((p) => (p.age += dt) < BLAZE_LIFE);
        paintFlame();
      }
      rings = rings.filter((r) => (r.age += dt) < 0.5);
      for (const r of rings) {
        ctx.globalAlpha = 1 - r.age / 0.5;
        ctx.strokeStyle = '#ff9c54';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 6 + r.age * 90, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Only runs while there is something to draw.
      frame = bits.length || rings.length || flame.length ? requestAnimationFrame(draw) : 0;
    };

    // Three passes, oldest segment first: a soft glow, an orange core, and a hot yellow centre.
    // Each segment thins and fades as it ages, so the flame tapers into the cursor's wake.
    const paintFlame = () => {
      // Normal blending, not 'lighter': additive orange over the cream page washed the background out.
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < flame.length; i += 1) {
        const a = flame[i - 1];
        const b = flame[i];
        const k = Math.max(0, 1 - b.age / BLAZE_LIFE);
        ctx.shadowColor = 'rgba(255, 110, 30, 0.9)';
        ctx.shadowBlur = 10 * k;
        ctx.strokeStyle = `rgba(255, 120, 40, ${(0.12 * k).toFixed(3)})`;
        ctx.lineWidth = 2 + 12 * k;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      for (let i = 1; i < flame.length; i += 1) {
        const a = flame[i - 1];
        const b = flame[i];
        const k = Math.max(0, 1 - b.age / BLAZE_LIFE);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `rgba(255, 156, 84, ${(0.4 * k).toFixed(3)})`;
        ctx.lineWidth = 1 + 4 * k;
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 217, 155, ${(0.45 * k).toFixed(3)})`;
        ctx.lineWidth = 1.5 * k;
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const drop = (x: number, y: number, speed: number, life: number) => {
      if (bits.length >= MAX) return;
      const angle = Math.random() * Math.PI * 2;
      // The training section's clicks throw embers, not code, so nothing falling is left there.
      bits.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life,
        char: GLYPHS[(Math.random() * GLYPHS.length) | 0],
        color: blaze ? EMBERS[(Math.random() * EMBERS.length) | 0] : COLORS[(Math.random() * COLORS.length) | 0],
        dot: blaze,
      });
    };

    const move = (e: PointerEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      const card = target?.closest<HTMLElement>(CARDS);
      if (card) {
        const box = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - box.left}px`);
        card.style.setProperty('--my', `${e.clientY - box.top}px`);
      }
      const over = target?.closest(CLICKABLE) ?? null;
      if (over !== hovered) {
        hovered = over;
        const now = performance.now();
        if (over && e.pointerType === 'mouse' && now - lastNote > 70) {
          lastNote = now;
          playTouch('hover', Math.round(over.getBoundingClientRect().top / 44));
        }
      }
      if (reduced.matches || e.pointerType !== 'mouse') return;
      if (blaze) {
        pointer = { x: e.clientX, y: e.clientY };
        // A fresh flame starts at the cursor instead of sliding in from the last place it was.
        if (!flame.length) head = { ...pointer };
        wake();
        return;
      }
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 22) return;
      from = { x: e.clientX, y: e.clientY };
      drop(e.clientX + 6, e.clientY + 14, 14, 0.7);
      wake();
    };
    const press = (e: PointerEvent) => {
      const target = e.target instanceof Element ? e.target.closest(CLICKABLE) : null;
      if (target) playTouch('press', Math.round(target.getBoundingClientRect().top / 44));
      if (reduced.matches) return;
      rings.push({ x: e.clientX, y: e.clientY, age: 0 });
      for (let i = 0; i < (target ? 14 : 5); i += 1) drop(e.clientX, e.clientY, 60 + Math.random() * 110, 0.8);
      wake();
    };

    size();
    window.addEventListener('resize', size);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', press, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', size);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', press);
    };
  }, [blaze]);

  return <canvas ref={ref} className="touch-fx" aria-hidden="true" />;
}
