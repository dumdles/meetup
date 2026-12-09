"use client";
// A short burst of confetti from both bottom corners. Skipped for people who prefer less motion.

const COLORS = ["#5b3df5", "#ff8a5b", "#2fb57d", "#ffd166", "#8e76f8", "#ff6b9a"];

export function confetti() {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const W = window.innerWidth;
  const H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, { position: "fixed", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "200" });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas.remove();
  ctx.scale(dpr, dpr);

  const pieces = Array.from({ length: 150 }, (_, i) => {
    const left = i % 2 === 0;
    const angle = ((left ? -62 : -118) * Math.PI) / 180 + (Math.random() - 0.5) * 0.8;
    const speed = (11 + Math.random() * 10) * Math.min(1.25, Math.max(0.8, H / 800));
    return {
      x: left ? -8 : W + 8,
      y: H * 0.82,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 6 + Math.random() * 6,
      rot: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.35,
      color: COLORS[i % COLORS.length],
      shape: i % 3,
    };
  });

  const start = performance.now();
  let last = start;
  function frame(now: number) {
    const dt = Math.min((now - last) / 16.67, 3); // keep the same speed on 60 Hz and 120 Hz screens
    last = now;
    const t = now - start;
    ctx!.clearRect(0, 0, W, H);
    ctx!.globalAlpha = Math.max(0, 1 - Math.max(0, t - 1700) / 700);
    for (const p of pieces) {
      p.vy += 0.34 * dt;
      p.vx *= Math.pow(0.985, dt);
      p.vy *= Math.pow(0.985, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      ctx!.save();
      ctx!.translate(p.x, p.y);
      ctx!.rotate(p.rot);
      ctx!.fillStyle = p.color;
      if (p.shape === 0) {
        ctx!.beginPath();
        ctx!.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx!.fill();
      } else {
        ctx!.fillRect(-p.size / 2, -p.size / 2, p.size, p.shape === 1 ? p.size * 1.4 : p.size * 0.45);
      }
      ctx!.restore();
    }
    if (t < 2400) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}
