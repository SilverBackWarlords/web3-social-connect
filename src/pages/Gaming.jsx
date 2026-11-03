import React, { useEffect, useRef } from "react";

export default function GamingPage({ goldBalance, tapCount }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let animationFrameId;

    canvas.width = canvas.parentElement.clientWidth || 600;
    canvas.height = 400;

    // Node count scales dynamically with earned gold/taps (minimum 20, up to 50 nodes)
    const dynamicNodeCount = Math.min(20 + Math.floor(tapCount * 3), 50);

    const nodes = Array.from({ length: dynamicNodeCount }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * (1 + goldBalance * 0.02),
      vy: (Math.random() - 0.5) * (1 + goldBalance * 0.02),
      radius: Math.random() * 3 + 2,
    }));

    const render = () => {
      ctx.fillStyle = "#06080d";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 120) {
            ctx.beginPath();
            // Network lines glow brighter as gold balance increases
            const alpha = (1 - dist / 120) * (0.5 + Math.min(goldBalance * 0.01, 0.5));
            ctx.strokeStyle = `rgba(0, 240, 255, ${alpha})`;
            ctx.lineWidth = 0.9;
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.stroke();
          }
        }
      }

      nodes.forEach((node) => {
        node.x += node.vx;
        node.y += node.vy;

        if (node.x < 0 || node.x > canvas.width) node.vx *= -1;
        if (node.y < 0 || node.y > canvas.height) node.vy *= -1;

        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
        ctx.fillStyle = goldBalance > 0 ? "#fbbf24" : "#00f0ff"; // Turns gold when balance > 0!
        ctx.shadowBlur = 10;
        ctx.shadowColor = goldBalance > 0 ? "#fbbf24" : "#00f0ff";
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animationFrameId);
  }, [goldBalance, tapCount]);

  return (
    <div style={{ background: "#090d16", borderRadius: "12px", padding: "20px", border: "1px solid #00f0ff40" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: "10px" }}>
        <h2 style={{ color: "#00f0ff", margin: 0, fontSize: "1.2rem", fontFamily: "monospace" }}>
          🎮 FLEET COMMAND SIMULATOR v1.0
        </h2>
        <div style={{ display: "flex", gap: "8px" }}>
          <span style={{ background: "#fbbf2420", color: "#fbbf24", border: "1px solid #fbbf24", padding: "2px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "bold" }}>
            MESH SYNC: {goldBalance.toFixed(2)}g
          </span>
          <span style={{ background: "#00f0ff20", color: "#00f0ff", border: "1px solid #00f0ff", padding: "2px 8px", borderRadius: "4px", fontSize: "11px" }}>
            NODES: {20 + Math.floor(tapCount * 3)}
          </span>
        </div>
      </div>
      <p style={{ color: "#8a99ad", fontSize: "13px", marginTop: 0 }}>
        Active Base L2 Swarm Node Telemetry &mdash; nodes and velocity scale dynamically with your earned gold balance.
      </p>
      
      <div style={{ width: "100%", overflow: "hidden", borderRadius: "8px", border: "1px solid #1e293b" }}>
        <canvas ref={canvasRef} style={{ width: "100%", display: "block" }} />
      </div>
    </div>
  );
}
