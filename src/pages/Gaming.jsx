import React, { useEffect, useMemo, useRef, useState } from "react";
import { loadThreeJS } from "../utils/loadThree";

const LEADERS = [
  { handle: "sovereign-alpha.eth", gold: 450.0, badge: "APEX NODE" },
  { handle: "base-navigator.eth", gold: 325.0, badge: "RELAY PRO" },
  { handle: "cipher-runner.eth", gold: 210.0, badge: "CIPHER ACE" },
  { handle: "mesh-warden.eth", gold: 125.0, badge: "SCOUT" },
];

export default function GamingPage({ goldBalance = 0, tapCount = 0, onSharedPulse }) {
  const threeRef = useRef(null);
  const canvasRef = useRef(null);
  const pulseRef = useRef(0);
  const overdriveRef = useRef(0);
  const tapRef = useRef(0);
  const wavesRef = useRef([]);

  const [mode, setMode] = useState("3d");
  const [loading3d, setLoading3d] = useState(true);
  const [scans, setScans] = useState(0);
  const [showTip, setShowTip] = useState(true);
  const [liveLeaders, setLiveLeaders] = useState(LEADERS);
  const [nodeInfo, setNodeInfo] = useState({
    id: "CORE-01",
    role: "Sovereign Relay Hub",
    ping: "12ms",
    status: "SYNCED",
  });

  const pulseCount = Number(tapCount || 0);
  tapRef.current = pulseCount;
  const nodesTotal = Math.min(20 + Math.floor((pulseCount % 20) * 2), 60);
  const tier =
    goldBalance >= 250
      ? "APEX SWARM"
      : goldBalance >= 50
      ? "OVERDRIVE"
      : goldBalance > 0
      ? "ACTIVE SYNC"
      : "STANDBY";

  useEffect(() => {
    const baseUrl = (
      import.meta.env?.VITE_BACKEND_URL || "https://web3-social-connect.onrender.com"
    ).replace(/\/$/, "");
    let active = true;

    fetch(`${baseUrl}/api/leaderboard`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.leaders) || data.leaders.length === 0) return;
        setLiveLeaders(
          data.leaders.map((item, idx) => {
            const raw = String(item.handle || item.fid || idx + 1)
              .trim()
              .replace(/^fid-(0x[a-fA-F0-9]{40})$/i, "$1");
            const clean = /^0x[a-fA-F0-9]{40}$/.test(raw)
              ? `${raw.slice(0, 6)}...${raw.slice(-4)}`
              : /^\d+$/.test(raw)
              ? `FID #${raw}`
              : raw;
            return {
              handle: clean,
              gold: Number(item.gold ?? 0),
              badge: item.badge || "FLEET NODE",
            };
          })
        );
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const [pulsing, setPulsing] = useState(false);

  const onPulse = async () => {
    const tapsNow = tapRef.current;
    const nextTaps = tapsNow + 1;
    tapRef.current = nextTaps;
    const burstGain = Math.min(1.4 + Math.log10(nextTaps + 1) * 1.1, 3.8);
    pulseRef.current = Math.min(pulseRef.current + burstGain, 4.2);
    overdriveRef.current = Math.min(overdriveRef.current + 0.65 + Math.min(nextTaps * 0.002, 1.2), 2.2);
    wavesRef.current.push({ radius: 12, alpha: 0.85, speed: 5.5 + Math.min(nextTaps * 0.008, 4.5) });
    const next = scans + 1;
    setScans(next);
    const num = String((next % Math.max(nodesTotal, 1)) + 1).padStart(2, "0");
    setNodeInfo({
      id: `NODE-${num}`,
      role: next % 2 === 0 ? "Base L2 Validator" : "Cipher Relay",
      ping: `${9 + (next % 8)}ms`,
      status: goldBalance > 0 ? "GOLD-LOCKED" : "VERIFIED",
    });

    if (typeof onSharedPulse === "function" && !pulsing) {
      setPulsing(true);
      try {
        await onSharedPulse();
      } finally {
        setPulsing(false);
      }
    }
  };

  useEffect(() => {
    if (mode !== "3d") return;
    let dead = false;
    let renderer;
    let controls;
    let rafId;

    setLoading3d(true);

    loadThreeJS()
      .then((THREE) => {
        if (dead || !threeRef.current) return;
        setLoading3d(false);

        const el = threeRef.current;
        const w = el.clientWidth || 340;
        const h = el.clientHeight || 265;
        const gold = Number(goldBalance || 0) > 0;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color("#060a12");

        const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 1000);
        camera.position.set(0, 1.15, 6.6);

        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "default" });
        renderer.setSize(w, h);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        el.appendChild(renderer.domElement);

        if (THREE.OrbitControls) {
          controls = new THREE.OrbitControls(camera, renderer.domElement);
          controls.enableDamping = true;
          controls.dampingFactor = 0.08;
          controls.enablePan = false;
          controls.enableZoom = false;
          controls.enableRotate = true;
          controls.minDistance = 6.6;
          controls.maxDistance = 6.6;
        }

        scene.add(new THREE.AmbientLight(0xffffff, 0.8));
        const light = new THREE.PointLight(gold ? 0xfbbf24 : 0x00f0ff, 2.1, 40);
        light.position.set(4, 5, 6);
        scene.add(light);

        const core = new THREE.Mesh(
          new THREE.IcosahedronGeometry(1.15, 1),
          new THREE.MeshStandardMaterial({
            color: gold ? 0xfbbf24 : 0x00f0ff,
            emissive: gold ? 0x78350f : 0x0e7490,
            wireframe: true,
          })
        );
        scene.add(core);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.2, 0.02, 10, 56),
          new THREE.MeshBasicMaterial({
            color: gold ? 0xfbbf24 : 0x00f0ff,
            transparent: true,
            opacity: 0.35,
          })
        );
        ring.rotation.x = Math.PI / 2.4;
        scene.add(ring);

        const peers = new THREE.Group();
        scene.add(peers);

        const count = Math.min(nodesTotal, 24);
        const geo = new THREE.SphereGeometry(0.11, 10, 10);

        for (let i = 0; i < count; i++) {
          const phi = Math.acos(-1 + (2 * i) / count);
          const theta = Math.sqrt(count * Math.PI) * phi;
          const r = 2.55 + (i % 3) * 0.14;
          const mat = new THREE.MeshStandardMaterial({
            color: i % 3 === 0 ? 0xfbbf24 : i % 2 === 0 ? 0x4ade80 : 0x38bdf8,
          });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set(
            r * Math.cos(theta) * Math.sin(phi),
            r * Math.sin(theta) * Math.sin(phi),
            r * Math.cos(phi)
          );
          peers.add(mesh);
        }

        const clock = new THREE.Clock();
        const tick = () => {
          const t = clock.getElapsedTime();
          pulseRef.current = Math.max(0, pulseRef.current - 0.012);
          overdriveRef.current = Math.max(0, overdriveRef.current - 0.003);
          const b = pulseRef.current;
          const od = overdriveRef.current;
          const cruiseMult = 1.25 + Math.min(Math.log10(tapRef.current + 1) * 1.45, 3.2);
          const motionMult = cruiseMult * (1 + od * 0.45);

          core.rotation.x = t * (0.25 * motionMult + b * 1.35);
          core.rotation.y = t * (0.38 * motionMult + b * 1.65);
          ring.rotation.z = t * (0.22 * cruiseMult + od * 0.35);
          peers.rotation.y = -t * (0.14 * motionMult + b * 0.65);

          const s = 1 + Math.sin(t * (2.5 + od * 2)) * 0.035 + b * 0.16 + od * 0.08;
          core.scale.set(s, s, s);

          if (controls) controls.update();
          renderer.render(scene, camera);
          rafId = requestAnimationFrame(tick);
        };
        tick();

        const onResize = () => {
          if (!el) return;
          const nextW = el.clientWidth || 340;
          const nextH = el.clientHeight || 265;
          camera.aspect = nextW / nextH;
          camera.updateProjectionMatrix();
          renderer.setSize(nextW, nextH);
        };
        window.addEventListener("resize", onResize);

        el._clean = () => {
          window.removeEventListener("resize", onResize);
          if (rafId) cancelAnimationFrame(rafId);
          if (controls) controls.dispose();
          if (renderer?.domElement?.parentNode) {
            renderer.domElement.parentNode.removeChild(renderer.domElement);
          }
          renderer?.dispose();
        };
      })
      .catch(() => {
        if (!dead) {
          setLoading3d(false);
          setMode("2d");
        }
      });

    return () => {
      dead = true;
      if (threeRef.current?._clean) threeRef.current._clean();
    };
  }, [mode, goldBalance]);

  useEffect(() => {
    if (mode !== "2d") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let rafId;

    canvas.width = canvas.parentElement?.clientWidth || 340;
    canvas.height = 265;

    const gold = Number(goldBalance || 0) > 0;
    const speed = 0.85 + Math.min(Number(goldBalance || 0) * 0.01, 1.2);
    const count2d = Math.min(nodesTotal, 36);

    const pts = Array.from({ length: count2d }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * speed,
      vy: (Math.random() - 0.5) * speed,
      r: Math.random() * 2.2 + 2.2,
    }));

    const draw = () => {
      pulseRef.current = Math.max(0, pulseRef.current - 0.012);
          overdriveRef.current = Math.max(0, overdriveRef.current - 0.003);
      const b = pulseRef.current;
      const od = overdriveRef.current;
      const cruiseMult = 1.25 + Math.min(Math.log10(tapRef.current + 1) * 1.45, 3.2);

      ctx.fillStyle = "rgba(6, 8, 13, 0.28)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const centerX = canvas.width * 0.5;
      const centerY = canvas.height * 0.5;
      const maxRadius = Math.hypot(centerX, centerY) * 1.15;
      const nextWaves = [];
      for (const w of wavesRef.current) {
        w.radius += w.speed * (1 + b * 0.35 + od * 0.2);
        w.alpha *= 0.955;
        if (w.alpha > 0.03 && w.radius < maxRadius) {
          ctx.beginPath();
          ctx.arc(centerX, centerY, w.radius, 0, Math.PI * 2);
          ctx.strokeStyle = gold
            ? `rgba(251, 191, 36, ${w.alpha.toFixed(3)})`
            : `rgba(0, 240, 255, ${w.alpha.toFixed(3)})`;
          ctx.lineWidth = 1.6 + b * 0.7;
          ctx.stroke();
          nextWaves.push(w);
        }
      }
      wavesRef.current = nextWaves;

      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[i].x - pts[j].x;
          const dy = pts[i].y - pts[j].y;
          const d = Math.hypot(dx, dy);

          if (d < 105) {
            ctx.beginPath();
            const a = Math.min((1 - d / 105) * (0.5 + b * 0.35), 0.95);
            ctx.strokeStyle = gold
              ? `rgba(251, 191, 36, ${a})`
              : `rgba(0, 240, 255, ${a})`;
            ctx.lineWidth = 0.9 + b * 0.8;
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.stroke();
          }
        }
      }

      pts.forEach((p) => {
        const stepScale = cruiseMult * (1.35 + b * 2.4 + od * 0.85);
        p.x += p.vx * stepScale;
        p.y += p.vy * stepScale;

        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 2.4 + b * 1.2, 0, Math.PI * 2);
        ctx.fillStyle = gold ? "rgba(251, 191, 36, 0.18)" : "rgba(0, 240, 255, 0.18)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = gold ? "#fbbf24" : "#00f0ff";
        ctx.fill();
      });

      rafId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [mode, goldBalance, nodesTotal]);

  const board = useMemo(() => {
    const all = [
      ...liveLeaders,
      {
        handle: "You (Commander)",
        gold: Number(goldBalance || 0),
        badge: tier,
        me: true,
      },
    ];
    all.sort((a, b) => b.gold - a.gold);
    return all.map((row, i) => ({ ...row, rank: i + 1 }));
  }, [liveLeaders, goldBalance, tier]);

  return (
    <div
      style={{
        boxSizing: "border-box",
        width: "100%",
        maxWidth: "100%",
        background: "#090d16",
        borderRadius: "12px",
        padding: "12px",
        border: "1px solid #00f0ff40",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        overflowX: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "8px",
          minWidth: 0,
        }}
      >
        <div style={{ minWidth: 0, flex: "1 1 160px" }}>
          <h2
            style={{
              color: "#00f0ff",
              margin: 0,
              fontSize: "1rem",
              fontFamily: "monospace",
              lineHeight: 1.25,
            }}
          >
            FLEET COMMAND v2.0
          </h2>
          <p style={{ color: "#8a99ad", fontSize: "11px", margin: "2px 0 0", lineHeight: 1.3 }}>
            Drag mesh to rotate or pulse fleet nodes.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
          <span
            style={{
              background: "#fbbf2420",
              color: "#fbbf24",
              border: "1px solid #fbbf24",
              padding: "2px 6px",
              borderRadius: "4px",
              fontSize: "10px",
              fontWeight: "bold",
            }}
          >
            {Number(goldBalance || 0).toFixed(2)}g
          </span>
          <span
            style={{
              background: "#00f0ff20",
              color: "#00f0ff",
              border: "1px solid #00f0ff",
              padding: "2px 6px",
              borderRadius: "4px",
              fontSize: "10px",
            }}
          >
            {nodesTotal} NODES
          </span>
          <span
            style={{
              background: "#34d39920",
              color: "#34d399",
              border: "1px solid #34d399",
              padding: "2px 6px",
              borderRadius: "4px",
              fontSize: "10px",
              fontWeight: "bold",
            }}
          >
            {tapCount} TAPS
          </span>
          <button
            type="button"
            onClick={() => setMode(mode === "3d" ? "2d" : "3d")}
            style={{
              background: "#0f172a",
              color: "#38bdf8",
              border: "1px solid #334155",
              borderRadius: "6px",
              padding: "3px 8px",
              fontSize: "10px",
              fontWeight: "bold",
              cursor: "pointer",
            }}
          >
            {mode === "3d" ? "2D View" : "3D View"}
          </button>
        </div>
      </div>

      {showTip && (
        <div
          style={{
            boxSizing: "border-box",
            width: "100%",
            background: "#0f172a",
            border: "1px solid #1e3a5f",
            borderRadius: "8px",
            padding: "7px 10px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "8px",
            fontSize: "11px",
            lineHeight: 1.35,
            color: "#cbd5e1",
          }}
        >
          <span style={{ minWidth: 0 }}>
            <strong style={{ color: "#38bdf8" }}>Alerts:</strong> Enable In-App alerts in
            Farcaster for daily cipher &amp; weekly rank drops.
          </span>
          <button
            type="button"
            onClick={() => setShowTip(false)}
            aria-label="Dismiss alert tip"
            style={{
              background: "none",
              border: "none",
              color: "#94a3b8",
              cursor: "pointer",
              padding: "0 2px",
              fontSize: "12px",
              flexShrink: 0,
            }}
          >
            x
          </button>
        </div>
      )}

      <div
        style={{
          boxSizing: "border-box",
          position: "relative",
          width: "100%",
          height: "265px",
          overflow: "hidden",
          borderRadius: "8px",
          border: "1px solid #1e293b",
          background: "#06080d",
          touchAction: "pan-y",
        }}
      >
        {mode === "3d" ? (
          <>
            {loading3d && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#38bdf8",
                  fontSize: "12px",
                }}
              >
                Loading 3D Mesh...
              </div>
            )}
            <div ref={threeRef} style={{ width: "100%", height: "100%" }} />
          </>
        ) : (
          <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block" }} />
        )}

        <div
          style={{
            position: "absolute",
            bottom: "10px",
            left: "8px",
            right: "8px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "6px",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              minWidth: 0,
              background: "rgba(6,10,18,0.88)",
              border: "1px solid #1e3a5f",
              borderRadius: "6px",
              padding: "4px 8px",
              fontSize: "10px",
              lineHeight: 1.25,
              color: "#cbd5e1",
              fontFamily: "monospace",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            <strong style={{ color: "#38bdf8" }}>{nodeInfo.id}</strong> &bull; {nodeInfo.role} (
            {nodeInfo.ping})
          </div>
          <button
            type="button"
            onClick={onPulse}
            style={{
              pointerEvents: "auto",
              flexShrink: 0,
              background: "#0284c7",
              color: "#fff",
              border: "1px solid #7dd3fc",
              borderRadius: "6px",
              padding: "5px 9px",
              fontSize: "11px",
              fontWeight: "bold",
              cursor: "pointer",
            }}
          >
            Pulse ({pulseCount})
          </button>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: "6px",
        }}
      >
        <div
          style={{
            minWidth: 0,
            background: "#0f172a",
            padding: "7px 5px",
            borderRadius: "6px",
            border: "1px solid #1e293b",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: "9px", color: "#94a3b8" }}>TIER</div>
          <div
            style={{
              fontSize: "11px",
              fontWeight: "bold",
              color: "#fbbf24",
              marginTop: "2px",
              overflowWrap: "anywhere",
            }}
          >
            {tier}
          </div>
        </div>
        <div
          style={{
            minWidth: 0,
            background: "#0f172a",
            padding: "7px 5px",
            borderRadius: "6px",
            border: "1px solid #1e293b",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: "9px", color: "#94a3b8" }}>PING</div>
          <div style={{ fontSize: "11px", fontWeight: "bold", color: "#38bdf8", marginTop: "2px" }}>
            {nodeInfo.ping}
          </div>
        </div>
        <div
          style={{
            minWidth: 0,
            background: "#0f172a",
            padding: "7px 5px",
            borderRadius: "6px",
            border: "1px solid #1e293b",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: "9px", color: "#94a3b8" }}>STATUS</div>
          <div
            style={{
              fontSize: "11px",
              fontWeight: "bold",
              color: "#4ade80",
              marginTop: "2px",
              overflowWrap: "anywhere",
            }}
          >
            {nodeInfo.status}
          </div>
        </div>
      </div>

      <div
        style={{
          boxSizing: "border-box",
          width: "100%",
          background: "#0b1120",
          borderRadius: "8px",
          border: "1px solid #1e293b",
          padding: "10px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "4px",
            marginBottom: "8px",
          }}
        >
          <span
            style={{
              color: "#fbbf24",
              fontSize: "11px",
              fontWeight: "bold",
              fontFamily: "monospace",
            }}
          >
            WEEKLY FLEET LEADERBOARD
          </span>
          <span style={{ color: "#64748b", fontSize: "10px" }}>Resets Sun 00:00 UTC</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
          {board.map((r) => (
            <div
              key={r.handle}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "6px",
                padding: "6px 8px",
                borderRadius: "6px",
                background: r.me ? "rgba(14, 165, 233, 0.16)" : "#0f172a",
                border: r.me ? "1px solid #38bdf8" : "1px solid #1e293b",
                fontSize: "11px",
                minWidth: 0,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  minWidth: 0,
                  flex: 1,
                }}
              >
                <span
                  style={{
                    color: r.rank === 1 ? "#fbbf24" : "#94a3b8",
                    fontWeight: "bold",
                    flexShrink: 0,
                  }}
                >
                  #{r.rank}
                </span>
                <span
                  style={{
                    color: r.me ? "#38bdf8" : "#e2e8f0",
                    fontWeight: r.me ? "bold" : "normal",
                    overflowWrap: "anywhere",
                  }}
                >
                  {r.handle}
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    fontSize: "9px",
                    padding: "2px 5px",
                    borderRadius: "4px",
                    background: "#1e293b",
                    color: "#94a3b8",
                  }}
                >
                  {r.badge}
                </span>
                <span
                  style={{
                    color: "#fbbf24",
                    fontWeight: "bold",
                    fontFamily: "monospace",
                  }}
                >
                  {r.gold.toFixed(2)}g
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
