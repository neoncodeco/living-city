"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useWorld } from "../store";
import { uniforms } from "./city-state";
import { seeded } from "./registry";

/** Falling streaks that travel with the camera, moved entirely in the shader. */
export function Rain() {
  const on = useWorld((s) => s.rain && s.mode !== "walk"), count = useWorld((s) => (s.level === "high" ? 5200 : 2000));
  const parts = useMemo(() => {
    if (!on) return null;
    const rnd = seeded(11), position = new Float32Array(count * 6), end = new Float32Array(count * 2), speed = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) { const x = rnd() * 70, y = rnd() * 40, z = rnd() * 70, v = 0.8 + rnd() * 0.5; position.set([x, y, z, x, y, z], i * 6); end.set([0, 1], i * 2); speed.set([v, v], i * 2); }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(position, 3)); geometry.setAttribute("end", new THREE.BufferAttribute(end, 1)); geometry.setAttribute("speed", new THREE.BufferAttribute(speed, 1));
    const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
      vertexShader: `attribute float end; attribute float speed; uniform float uTime; varying float vEnd; varying float vFar;
        void main() { vec3 p = position; p.y -= uTime * 21.0 * speed; p = mod(p - cameraPosition + vec3(35.0, 20.0, 35.0), vec3(70.0, 40.0, 70.0)) - vec3(35.0, 20.0, 35.0) + cameraPosition; p.y += end * 0.62; p.x += end * 0.05; vEnd = end; vec4 mv = viewMatrix * vec4(p, 1.0); vFar = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: "uniform float uWet; uniform vec3 uHaze; varying float vEnd; varying float vFar; void main() { gl_FragColor = vec4(uHaze + 0.35, uWet * 0.34 * vEnd * smoothstep(1.5, 5.0, vFar)); }" });
    return { geometry, material };
  }, [on, count]);
  useEffect(() => () => { parts?.geometry.dispose(); parts?.material.dispose(); }, [parts]);
  return parts ? <lineSegments geometry={parts.geometry} material={parts.material} frustumCulled={false} renderOrder={5} /> : null;
}
