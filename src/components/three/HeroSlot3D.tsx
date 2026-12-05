"use client";

import { useEffect, useRef } from "react";

/**
 * Hero 3D centrepiece — a BIG spinning gold coin ringed by gold
 * particles, with a gentle float and a moving shine light sweeping
 * the coin face. Presentation only: it never decides any game
 * result. Lazy-loaded via next/dynamic (ssr: false), pauses when
 * off-screen, resizes with its container, disposes on unmount, and
 * renders a single static frame when prefers-reduced-motion is set.
 * Budget: one small scene, no textures, transform/opacity motion only.
 */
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

      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(1.55, 1.55, 0.16, 64),
        new THREE.MeshStandardMaterial({ color: 0xf2c230, metalness: 0.9, roughness: 0.22 }),
      );
      coin.rotation.x = Math.PI / 2.4;
      scene.add(coin);
      // Raised rim + embossed "M" band so the coin reads as minted, not flat.
      const rimRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.42, 0.06, 12, 96),
        new THREE.MeshStandardMaterial({ color: 0xffd964, metalness: 0.95, roughness: 0.18 }),
      );
      rimRing.rotation.x = Math.PI / 2.4;
      rimRing.position.z = 0.09;
      scene.add(rimRing);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.15, 0.05, 12, 96),
        new THREE.MeshStandardMaterial({ color: 0xf2c230, metalness: 0.6, roughness: 0.35 }),
      );
      ring.rotation.x = Math.PI / 2.6;
      scene.add(ring);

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
        coin.rotation.z += 0.014;
        coin.rotation.x = Math.PI / 2.4 + Math.sin(t * 0.4) * 0.08;
        coin.position.y = Math.sin(t * 0.9) * 0.14;
        rimRing.rotation.z = coin.rotation.z;
        rimRing.rotation.x = coin.rotation.x;
        rimRing.position.y = coin.position.y;
        ring.rotation.z -= 0.004;
        ring.position.y = Math.sin(t * 0.9 + 0.6) * 0.08;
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

  return <div ref={mountRef} aria-hidden="true" style={{ width: "100%", minHeight: 260 }} />;
}
