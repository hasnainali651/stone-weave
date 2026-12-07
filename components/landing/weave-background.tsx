"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

export function WeaveBackground() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    const container = mountRef.current;
    const scene = new THREE.Scene();

    const getSize = () => ({
      width: container.clientWidth || window.innerWidth,
      height: container.clientHeight || window.innerHeight,
    });

    let { width, height } = getSize();

    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    camera.position.z = 5;

    const particleCount = 120;
    const positions = new Float32Array(particleCount * 3);
    const originalPositions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      const x = (Math.random() - 0.5) * 12;
      const y = (Math.random() - 0.5) * 12;
      const z = (Math.random() - 0.5) * 6;

      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;

      originalPositions[i3] = x;
      originalPositions[i3 + 1] = y;
      originalPositions[i3 + 2] = z;

      velocities[i3] = (Math.random() - 0.5) * 0.01;
      velocities[i3 + 1] = (Math.random() - 0.5) * 0.01;
      velocities[i3 + 2] = (Math.random() - 0.5) * 0.01;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.035,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });

    const particles = new THREE.Points(geometry, material);
    scene.add(particles);

    const lineMaterial = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
    });

    let lines: THREE.LineSegments | null = null;

    const mouse = new THREE.Vector3(-999, -999, 0);

    const onMouseMove = (event: MouseEvent) => {
      const nx = (event.clientX / window.innerWidth) * 2 - 1;
      const ny = -(event.clientY / window.innerHeight) * 2 + 1;
      mouse.x = nx * 6;
      mouse.y = ny * 3;
      mouse.z = 0;
    };
    window.addEventListener("mousemove", onMouseMove);

    let animationFrameId: number;
    let isDisposed = false;

    function animate() {
      if (isDisposed) return;
      animationFrameId = requestAnimationFrame(animate);

      const posAttr = geometry.attributes.position.array as Float32Array;
      const time = Date.now() * 0.0005;
      const repulsionRadius = 2.5;
      const particleVector = new THREE.Vector3();
      const direction = new THREE.Vector3();

      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;

        posAttr[i3] += velocities[i3] + Math.sin(time + i) * 0.002;
        posAttr[i3 + 1] += velocities[i3 + 1] + Math.cos(time + i) * 0.002;
        posAttr[i3 + 2] += velocities[i3 + 2];

        particleVector.set(posAttr[i3], posAttr[i3 + 1], posAttr[i3 + 2]);
        const dist = particleVector.distanceTo(mouse);

        if (dist < repulsionRadius) {
          const force = (repulsionRadius - dist) / repulsionRadius;
          direction.copy(particleVector).sub(mouse);
          if (direction.lengthSq() > 0) direction.normalize();
          posAttr[i3] += direction.x * force * 0.15;
          posAttr[i3 + 1] += direction.y * force * 0.15;
        }

        const origX = originalPositions[i3];
        const origY = originalPositions[i3 + 1];
        posAttr[i3] += (origX - posAttr[i3]) * 0.01;
        posAttr[i3 + 1] += (origY - posAttr[i3 + 1]) * 0.01;

        if (Math.abs(posAttr[i3]) > 8) velocities[i3] *= -1;
        if (Math.abs(posAttr[i3 + 1]) > 8) velocities[i3 + 1] *= -1;
      }
      geometry.attributes.position.needsUpdate = true;

      if (lines) {
        scene.remove(lines);
        lines.geometry.dispose();
      }

      const linePoints: number[] = [];
      for (let i = 0; i < particleCount; i++) {
        for (let j = i + 1; j < particleCount; j++) {
          const dx = posAttr[i * 3] - posAttr[j * 3];
          const dy = posAttr[i * 3 + 1] - posAttr[j * 3 + 1];
          const dz = posAttr[i * 3 + 2] - posAttr[j * 3 + 2];
          const distSq = dx * dx + dy * dy + dz * dz;
          if (distSq < 1.8) {
            linePoints.push(
              posAttr[i * 3],
              posAttr[i * 3 + 1],
              posAttr[i * 3 + 2],
              posAttr[j * 3],
              posAttr[j * 3 + 1],
              posAttr[j * 3 + 2]
            );
          }
        }
      }

      const lineGeometry = new THREE.BufferGeometry();
      lineGeometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(linePoints, 3)
      );
      lines = new THREE.LineSegments(lineGeometry, lineMaterial);
      scene.add(lines);

      particles.rotation.y += 0.0005;
      if (lines) lines.rotation.y = particles.rotation.y;

      renderer.render(scene, camera);
    }

    animate();

    const resize = () => {
      ({ width, height } = getSize());
      if (width === 0 || height === 0) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    window.addEventListener("resize", resize);
    resize();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("resize", resize);
      resizeObserver.disconnect();

      if (mountRef.current) {
        mountRef.current.removeChild(renderer.domElement);
      }

      geometry.dispose();
      material.dispose();
      lineMaterial.dispose();
      if (lines) {
        lines.geometry.dispose();
      }
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 w-full h-full z-0 pointer-events-none bg-transparent"
      aria-hidden
    />
  );
}
