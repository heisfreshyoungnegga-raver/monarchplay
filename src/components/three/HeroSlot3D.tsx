"use client";

import { useEffect, useRef } from "react";

/**
 * Hero 3D centrepiece — a spinning gold coin ringed by sapphire particles.
 * Presentation only: it never decides any game result. Lazy-loaded via
 * next/dynamic (ssr: false), pauses when off-screen, disposes on unmount,
 * and renders a single static frame when prefers-reduced-motion is set.
 * Budget: one small scene, no textures, transform/opacity motion only.
 */
export default function HeroSlot3D() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let renderer: import("three").WebGLRenderer | null = null;
    let observer: IntersectionObserver | null = null;
    const mount = mountRef.current;
    if (!mount) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      const THREE = await import("three");
      if (cancelled || !mountRef.current) return;
      const width = mount.clientWidth || 320;
      const height = 220;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.set(0, 0.4, 6);
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      mount.appendChild(renderer.domElement);

      scene.add(new THREE.AmbientLight(0xeef4ff, 0.7));
      const key = new THREE.DirectionalLight(0xffd964, 2.2);
      key.position.set(3, 4, 5);
      scene.add(key);
      const rim = new THREE.PointLight(0x3b82f6, 12, 20);
      rim.position.set(-3, -1, 2);
      scene.add(rim);

      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.15, 0.14, 48),
        new THREE.MeshStandardMaterial({ color: 0xf2c230, metalness: 0.85, roughness: 0.25 }),
      );
      coin.rotation.x = Math.PI / 2.4;
      scene.add(coin);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.7, 0.05, 12, 80),
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.6, roughness: 0.35 }),
      );
      ring.rotation.x = Math.PI / 2.6;
      scene.add(ring);

      const dots = new THREE.BufferGeometry();
      const count = 90;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.9 + Math.random() * 1.4;
        pos[i * 3] = Math.cos(a) * r;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 2.4;
        pos[i * 3 + 2] = Math.sin(a) * r;
      }
      dots.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      scene.add(new THREE.Points(dots, new THREE.PointsMaterial({ color: 0xffd964, size: 0.05 })));

      let visible = true;
      observer = new IntersectionObserver((entries) => { visible = entries[0]?.isIntersecting ?? true; }, { threshold: 0.05 });
      observer.observe(mount);

      const render = () => { renderer?.render(scene, camera); };
      if (reduced) { render(); return; }
      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (!visible) return;
        coin.rotation.z += 0.012;
        ring.rotation.z -= 0.004;
        render();
      };
      tick();
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      if (renderer) { renderer.dispose(); renderer.domElement.remove(); }
    };
  }, []);

  return <div ref={mountRef} aria-hidden="true" style={{ width: "100%", height: 220, marginTop: 8 }} />;
}
