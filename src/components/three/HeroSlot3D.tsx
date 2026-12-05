"use client";

import { useEffect, useRef } from "react";

/**
 * Hero 3D centrepiece — a BIG gold coin that reads as a COIN, face
 * toward the viewer: a procedural canvas face texture (minted rim,
 * crown, big "M", MONARCHPLAY arc) on the cylinder caps, gentle
 * wobble/float/shine so the face stays readable — the coin never
 * turns edge-on for more than a glance, and there is no orbital
 * ring (that is what made it read as a planet). Presentation only:
 * it never decides any game result. Lazy-loaded via next/dynamic
 * (ssr: false), pauses when off-screen, resizes with its container,
 * disposes on unmount, and renders a single static frame when
 * prefers-reduced-motion is set. Budget: one small scene, no
 * external images, transform/opacity motion only.
 */
function makeCoinFaceTexture(THREE: typeof import("three")): import("three").CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d canvas unavailable");
  const cx = 256;
  const cy = 256;
  const engrave = "#8a6410";

  // Gold face — radial gradient, light top-left, deep gold at the edge.
  const face = ctx.createRadialGradient(cx - 60, cy - 70, 40, cx, cy, 256);
  face.addColorStop(0, "#FFE9A8");
  face.addColorStop(0.45, "#FFD964");
  face.addColorStop(0.8, "#F2C230");
  face.addColorStop(1, "#D9A41C");
  ctx.fillStyle = face;
  ctx.fillRect(0, 0, 512, 512);

  // Minted rim: outer ring + inner ring + beaded (milled) ring.
  ctx.strokeStyle = engrave;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 246, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 228, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = engrave;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + 237 * Math.cos(a), cy + 237 * Math.sin(a), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crown — drawn with paths (no font dependency).
  ctx.fillStyle = engrave;
  ctx.beginPath();
  ctx.moveTo(196, 168);
  ctx.lineTo(196, 118);
  ctx.lineTo(224, 144);
  ctx.lineTo(256, 102);
  ctx.lineTo(288, 144);
  ctx.lineTo(316, 118);
  ctx.lineTo(316, 168);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(196, 168, 120, 16);
  ctx.beginPath();
  ctx.arc(256, 94, 7, 0, Math.PI * 2);
  ctx.fill();

  // Big "M" — the MonarchPlay mark.
  ctx.fillStyle = engrave;
  ctx.font = "800 185px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("M", cx, 300);

  // "MONARCHPLAY" along the bottom arc, inside the rim.
  const word = "MONARCHPLAY";
  ctx.font = "700 30px Arial, sans-serif";
  const radius = 196;
  const spread = Math.PI * 0.62; // total arc the word spans
  for (let i = 0; i < word.length; i++) {
    const t = word.length === 1 ? 0.5 : i / (word.length - 1);
    const angle = Math.PI / 2 - spread / 2 + t * spread;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(word[i], 0, 0);
    ctx.restore();
  }

  // Small diamonds flanking the "M".
  for (const x of [66, 446]) {
    ctx.save();
    ctx.translate(x, 300);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export default function HeroSlot3D() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let renderer: import("three").WebGLRenderer | null = null;
    let observer: IntersectionObserver | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const mount = mountRef.current;
    if (!mount) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      const THREE = await import("three");
      if (cancelled || !mountRef.current) return;
      const width = mount.clientWidth || 360;
      const height = Math.min(380, Math.max(260, Math.round(width * 0.72)));
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.set(0, 0.2, 5.4);
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      /* fitCanvas — the canvas must never be wider than its slot
         (narrow-hero fix, 2026-12-05): the renderer is created
         asynchronously, so its first size can be measured while the
         layout is still settling; a canvas wider than its grid item
         forces the column wider than the phone viewport and the coin
         clips at the right edge. maxWidth + height auto keeps the
         aspect ratio if the cap ever engages. */
      const fitCanvas = () => {
        if (!renderer) return;
        renderer.domElement.style.maxWidth = "100%";
        renderer.domElement.style.height = "auto";
        renderer.domElement.style.display = "block";
      };
      fitCanvas();
      mount.appendChild(renderer.domElement);

      scene.add(new THREE.AmbientLight(0xfff6d8, 0.7));
      const key = new THREE.DirectionalLight(0xffd964, 2.2);
      key.position.set(3, 4, 5);
      scene.add(key);
      const rim = new THREE.PointLight(0xf2c230, 12, 20);
      rim.position.set(-3, -1, 2);
      scene.add(rim);
      // Shine light — orbits slowly so a specular highlight sweeps the coin face.
      const shine = new THREE.PointLight(0xffffff, 20, 12);
      scene.add(shine);

      // The coin: cylinder with its flat faces toward the camera
      // (rotation.x = PI/2 puts the cylinder axis along Z). Both caps
      // carry the procedural face texture; the edge is plain gold.
      const faceTex = makeCoinFaceTexture(THREE);
      const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, metalness: 0.35, roughness: 0.32 });
      const edgeMat = new THREE.MeshStandardMaterial({ color: 0xd9a41c, metalness: 0.9, roughness: 0.28 });
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.16, 64), [edgeMat, faceMat, faceMat]);
      // Slight base tilt so the face has depth, never edge-on.
      coin.rotation.x = Math.PI / 2 - 0.18;
      coin.rotation.y = 0.22;
      const coinGroup = new THREE.Group();
      coinGroup.add(coin);
      scene.add(coinGroup);

      const dots = new THREE.BufferGeometry();
      const count = 150;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 2.4 + Math.random() * 1.6;
        pos[i * 3] = Math.cos(a) * r;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 3;
        pos[i * 3 + 2] = Math.sin(a) * r;
      }
      dots.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const points = new THREE.Points(dots, new THREE.PointsMaterial({ color: 0xffd964, size: 0.05 }));
      scene.add(points);

      let visible = true;
      observer = new IntersectionObserver((entries) => { visible = entries[0]?.isIntersecting ?? true; }, { threshold: 0.05 });
      observer.observe(mount);
      resizeObserver = new ResizeObserver(() => {
        if (!renderer || !mountRef.current) return;
        const w = mountRef.current.clientWidth || 360;
        const h = Math.min(380, Math.max(260, Math.round(w * 0.72)));
        renderer.setSize(w, h);
        fitCanvas();
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      });
      resizeObserver.observe(mount);

      const render = () => { renderer?.render(scene, camera); };
      if (reduced) { render(); return; }
      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (!visible) return;
        const t = performance.now() / 1000;
        // Gentle wobble only: the face stays toward the viewer and
        // readable at all times — no full spin, no edge-on stretches.
        coin.rotation.y = 0.22 + Math.sin(t * 0.45) * 0.26;
        coin.rotation.z = Math.sin(t * 0.3) * 0.08;
        coinGroup.position.y = Math.sin(t * 0.9) * 0.14;
        shine.position.set(Math.cos(t * 0.7) * 3, 1.5 + Math.sin(t * 0.5), 2.5);
        points.rotation.y += 0.0009;
        render();
      };
      tick();
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      resizeObserver?.disconnect();
      if (renderer) { renderer.dispose(); renderer.domElement.remove(); }
    };
  }, []);

  return <div ref={mountRef} aria-hidden="true" style={{ width: "100%", minHeight: 260, minWidth: 0, overflow: "hidden" }} />;
}
