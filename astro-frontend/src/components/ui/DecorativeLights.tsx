import { useEffect, useRef } from "react";

export default function DecorativeLights() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const draw = () => {
      const width = canvas.clientWidth;
      const scale = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      ctx.scale(scale, scale);

      const strands = Math.max(2, Math.round(width / 340));
      const span = width / strands;
      const bulbs = span < 260 ? 5 : 7;

      // Keep each complete arc inside the existing navbar overlay.
      for (let strand = 0; strand < strands; strand++) {
        const left = strand * span;
        ctx.strokeStyle = "#bc8b3a";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, 10);
        ctx.quadraticCurveTo(left + span / 2, 20, left + span, 10);
        ctx.stroke();

        for (let i = 0; i < bulbs; i++) {
          const t = (i + 0.5) / bulbs;
          const x = left + t * span;
          const y = 18 + 20 * t * (1 - t);
          const gold = (strand * bulbs + i) % 2 === 0;

          const glow = ctx.createRadialGradient(x, y, 3, x, y, 16);
          glow.addColorStop(0, gold ? "#ffbf32ad" : "#f7d696a6");
          glow.addColorStop(1, "#ffcb5700");
          ctx.fillStyle = glow;
          ctx.fillRect(x - 16, y - 16, 32, 32);

          ctx.fillStyle = "#906225";
          ctx.fillRect(x - 2, y - 8, 4, 3.5);

          const glass = ctx.createRadialGradient(x - 1, y - 1.5, 1, x, y, 5.5);
          glass.addColorStop(0, "#fffef4");
          glass.addColorStop(0.55, gold ? "#ffde63" : "#fff7df");
          glass.addColorStop(1, gold ? "#e59505" : "#d7b575");
          ctx.fillStyle = glass;
          ctx.beginPath();
          ctx.arc(x, y, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    draw();
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "absolute",
        top: "-10px",
        left: 0,
        width: "100%",
        height: "40px",
        pointerEvents: "none",
        zIndex: 5,
      }}
    />
  );
}
