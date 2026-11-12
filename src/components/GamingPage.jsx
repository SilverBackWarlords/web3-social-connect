import React, { useEffect, useRef, useState } from "react";
import { loadThreeJS } from "../utils/loadThree";

export default function GamingPage({ tapCount = 0 }) {
  const mountRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [nodeStats, setNodeStats] = useState({ activeNodes: 12, latency: "14ms", syncStatus: "OPTIMIZED" });

  useEffect(() => {
    let cancelled = false;
    let renderer, animationFrameId;

    loadThreeJS()
      .then((THREE) => {
        if (cancelled || !mountRef.current) return;
        setLoading(false);

        const currentMount = mountRef.current;

        // 1. Scene, Camera, Renderer Setup
        const scene = new THREE.Scene();
        scene.background = new THREE.Color("#0b0f17");

        const camera = new THREE.PerspectiveCamera(
          60,
          currentMount.clientWidth / currentMount.clientHeight,
          0.1,
          1000
        );
        camera.position.z = 7;

        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        currentMount.appendChild(renderer.domElement);

        // 2. Lighting
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
        scene.add(ambientLight);

        const pointLight = new THREE.PointLight(0x00f0ff, 2, 50);
        pointLight.position.set(5, 5, 5);
        scene.add(pointLight);

        // 3. Create Sovereign Central Core Node
        const coreGeometry = new THREE.IcosahedronGeometry(1.2, 2);
        const coreMaterial = new THREE.MeshStandardMaterial({
          color: 0x00f0ff,
          wireframe: true,
          roughness: 0.2,
          metalness: 0.8,
        });
        const coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
        scene.add(coreMesh);

        // 4. Create Orbiting Peer Nodes
        const peerGroup = new THREE.Group();
        scene.add(peerGroup);

        const peerCount = 18;
        for (let i = 0; i < peerCount; i++) {
          const phi = Math.acos(-1 + (2 * i) / peerCount);
          const theta = Math.sqrt(peerCount * Math.PI) * phi;

          const x = 3.2 * Math.cos(theta) * Math.sin(phi);
          const y = 3.2 * Math.sin(theta) * Math.sin(phi);
          const z = 3.2 * Math.cos(phi);

          const nodeGeo = new THREE.SphereGeometry(0.12, 16, 16);
          const nodeMat = new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0x4ade80 : 0xeab308,
            emissive: i % 2 === 0 ? 0x166534 : 0x854d0e,
          });
          const nodeMesh = new THREE.Mesh(nodeGeo, nodeMat);
          nodeMesh.position.set(x, y, z);
          peerGroup.add(nodeMesh);
        }

        // 5. Animation Loop
        const clock = new THREE.Clock();

        const animate = () => {
          const elapsedTime = clock.getElapsedTime();

          coreMesh.rotation.x = elapsedTime * 0.3;
          coreMesh.rotation.y = elapsedTime * 0.4;
          peerGroup.rotation.y = elapsedTime * -0.15;

          const pulseFactor = 1 + Math.sin(elapsedTime * 3) * 0.05 * (1 + tapCount * 0.01);
          coreMesh.scale.set(pulseFactor, pulseFactor, pulseFactor);

          renderer.render(scene, camera);
          animationFrameId = requestAnimationFrame(animate);
        };

        animate();

        // 6. Responsive Window Resize Handler
        const handleResize = () => {
          if (!currentMount) return;
          camera.aspect = currentMount.clientWidth / currentMount.clientHeight;
          camera.updateProjectionMatrix();
          renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
        };

        window.addEventListener("resize", handleResize);

        // Store cleanup ref
        currentMount._cleanup = () => {
          window.removeEventListener("resize", handleResize);
          cancelAnimationFrame(animationFrameId);
          if (renderer.domElement && renderer.domElement.parentNode) {
            renderer.domElement.parentNode.removeChild(renderer.domElement);
          }
          renderer.dispose();
        };
      })
      .catch((err) => console.error("Failed to load Three.js dynamically:", err));

    return () => {
      cancelled = true;
      if (mountRef.current && mountRef.current._cleanup) {
        mountRef.current._cleanup();
      }
    };
  }, [tapCount]);

  return (
    <div style={{
      background: "#0b0f17",
      border: "1px solid #1e293b",
      borderRadius: "12px",
      padding: "20px",
      boxShadow: "0 4px 20px rgba(0, 0, 0, 0.4)",
      display: "flex",
      flexDirection: "column",
      gap: "16px",
      width: "100%",
      boxSizing: "border-box"
    }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #1e293b", paddingBottom: "12px" }}>
        <div>
          <h2 style={{ color: "#38bdf8", margin: "0 0 4px 0", fontSize: "1.1rem", fontWeight: "bold" }}>
            🌌 3D Decentralized Node Mesh Simulator
          </h2>
          <p style={{ color: "#cbd5e1", fontSize: "0.85rem", margin: 0 }}>
            Real-time WebGL swarm topology &amp; Base L2 peer telemetry
          </p>
        </div>
        <div style={{ background: "#052e16", border: "1px solid #15803d", padding: "4px 8px", borderRadius: "12px", fontSize: "0.75rem", color: "#4ade80", fontWeight: "bold" }}>
          LIVE MESH
        </div>
      </div>

      {/* 3D Canvas Viewport */}
      <div style={{ position: "relative", width: "100%", height: "320px", borderRadius: "8px", overflow: "hidden", background: "#030712", border: "1px solid #1e293b" }}>
        {loading && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#38bdf8", fontSize: "0.9rem", fontFamily: "monospace" }}>
            Loading 3D Engine...
          </div>
        )}
        <div ref={mountRef} style={{ width: "100%", height: "100%" }} />
      </div>

      {/* Telemetry Footer Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
        <div style={{ background: "#0f172a", padding: "10px", borderRadius: "6px", border: "1px solid #334155", textAlign: "center" }}>
          <div style={{ fontSize: "0.7rem", color: "#cbd5e1" }}>ACTIVE PEERS</div>
          <div style={{ fontSize: "0.95rem", fontWeight: "bold", color: "#4ade80", marginTop: "2px" }}>{nodeStats.activeNodes} Nodes</div>
        </div>
        <div style={{ background: "#0f172a", padding: "10px", borderRadius: "6px", border: "1px solid #334155", textAlign: "center" }}>
          <div style={{ fontSize: "0.7rem", color: "#cbd5e1" }}>PING LATENCY</div>
          <div style={{ fontSize: "0.95rem", fontWeight: "bold", color: "#38bdf8", marginTop: "2px" }}>{nodeStats.latency}</div>
        </div>
        <div style={{ background: "#0f172a", padding: "10px", borderRadius: "6px", border: "1px solid #334155", textAlign: "center" }}>
          <div style={{ fontSize: "0.7rem", color: "#cbd5e1" }}>SYNC STATE</div>
          <div style={{ fontSize: "0.95rem", fontWeight: "bold", color: "#fbbf24", marginTop: "2px" >>> nodeStats.syncStatus}</div>
        </div>
      </div>
    </div>
  );
}
