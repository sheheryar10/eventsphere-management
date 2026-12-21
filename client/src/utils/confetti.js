const COLORS = ["#6366f1", "#8b5cf6", "#d946ef", "#f59e0b", "#10b981", "#ef4444"];

/**
 * Small dependency-free confetti burst for celebratory moments
 * (session booked, application approved). Respects reduced-motion.
 */
export function celebrate(count = 38) {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText =
    "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden";
  document.body.appendChild(layer);

  const cx = window.innerWidth / 2;
  const cy = window.innerHeight * 0.34;

  for (let i = 0; i < count; i++) {
    const piece = document.createElement("span");
    const size = 6 + Math.random() * 6;
    piece.style.cssText = [
      "position:absolute",
      `left:${cx}px`,
      `top:${cy}px`,
      `width:${size}px`,
      `height:${size * (0.5 + Math.random())}px`,
      `background:${COLORS[i % COLORS.length]}`,
      `border-radius:${Math.random() > 0.5 ? "50%" : "2px"}`,
      "will-change:transform,opacity",
    ].join(";");
    layer.appendChild(piece);

    const angle = Math.random() * Math.PI * 2;
    const distance = 120 + Math.random() * 240;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance * 0.75 - 70;
    const rot = (Math.random() - 0.5) * 720;

    const anim = piece.animate(
      [
        { transform: "translate(-50%, -50%) translate(0, 0) rotate(0deg)", opacity: 1 },
        {
          transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) rotate(${rot}deg)`,
          opacity: 1,
          offset: 0.62,
        },
        {
          transform: `translate(-50%, -50%) translate(${dx}px, ${dy + 190}px) rotate(${rot + 180}deg)`,
          opacity: 0,
        },
      ],
      {
        duration: 1100 + Math.random() * 500,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        fill: "forwards",
      }
    );
    anim.onfinish = () => piece.remove();
  }

  setTimeout(() => layer.remove(), 2200);
}
