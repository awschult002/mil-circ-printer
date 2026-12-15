import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cancelPreview, nextPreviewEpoch, previewConnector } from "@/lib/connector/build-client";
import { FINISHES, partNumber } from "@/lib/connector/spec";
import { useBench } from "@/lib/connector/store";

interface MeshPart {
  id: string;
  positions: Float32Array;
  indices: Uint32Array;
}

// CAD look: neutral gray-blue metal, darker for the non-metal insert and panel.
const CAD_METAL = 0x9aa7b4;
const ROLE_COLOR: Record<string, number> = {
  insert: 0x4b525a,
  panel: 0x6f7880,
};

/** Crease angle: faces meeting at more than this get a hard edge, flatter ones stay smooth. */
const CREASE_ANGLE = THREE.MathUtils.degToRad(30);
const EDGE_COLOR = 0x1b2128;

function toGeometry(part: MeshPart) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(part.positions, 3));
  geo.setIndex(new THREE.BufferAttribute(part.indices, 1));
  // Smooth normals within a face, split at sharp edges, so planar faces read flat.
  return toCreasedNormals(geo, CREASE_ANGLE);
}

/** A shaded solid with dark feature edges drawn over it. */
function cadPart(part: MeshPart, color: THREE.ColorRepresentation) {
  const geometry = toGeometry(part);
  const material = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.05,
    roughness: 0.72,
    // Push the surface back a hair so the edge lines on it do not z-fight.
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const mesh = new THREE.Mesh(geometry, material);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry, THREE.MathUtils.radToDeg(CREASE_ANGLE)),
    new THREE.LineBasicMaterial({ color: EDGE_COLOR }),
  );
  mesh.add(edges);
  mesh.userData.role = part.id;
  mesh.name = part.id;
  return mesh;
}

function disposePart(object: THREE.Object3D) {
  object.traverse((child) => {
    const drawable = child as THREE.Mesh | THREE.LineSegments;
    drawable.geometry?.dispose();
    const mat = drawable.material;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else mat?.dispose();
  });
}

function framePair(api: {
  scene: THREE.Scene;
  primary: THREE.Group;
  mate: THREE.Group;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  grid: THREE.GridHelper;
}) {
  const box = new THREE.Box3();
  if (api.primary.children.length) box.expandByObject(api.primary);
  if (api.mate.visible && api.mate.children.length) box.expandByObject(api.mate);
  if (box.isEmpty()) return;
  const center = box.getCenter(new THREE.Vector3());
  const dir = new THREE.Vector3(0.72, 0.46, 0.78).normalize();
  const zAxis = dir.clone();
  const xAxis = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), zAxis).normalize();
  const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
  const corners = [
    new THREE.Vector3(box.min.x, box.min.y, box.min.z),
    new THREE.Vector3(box.min.x, box.min.y, box.max.z),
    new THREE.Vector3(box.min.x, box.max.y, box.min.z),
    new THREE.Vector3(box.min.x, box.max.y, box.max.z),
    new THREE.Vector3(box.max.x, box.min.y, box.min.z),
    new THREE.Vector3(box.max.x, box.min.y, box.max.z),
    new THREE.Vector3(box.max.x, box.max.y, box.min.z),
    new THREE.Vector3(box.max.x, box.max.y, box.max.z),
  ];
  let halfW = 8;
  let halfH = 8;
  for (const corner of corners) {
    const rel = corner.sub(center);
    halfW = Math.max(halfW, Math.abs(rel.dot(xAxis)));
    halfH = Math.max(halfH, Math.abs(rel.dot(yAxis)));
  }
  const vFov = (api.camera.fov * Math.PI) / 180;
  const aspect = Math.max(api.camera.aspect || 1, 0.45);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  const dist = Math.max(halfW / Math.tan(hFov / 2), halfH / Math.tan(vFov / 2)) * 1.18;
  api.camera.position.copy(center).addScaledVector(dir, dist);
  api.controls.target.copy(center);
  api.camera.near = Math.max(0.08, dist / 200);
  api.camera.far = dist * 16;
  api.camera.updateProjectionMatrix();
  const fog = api.scene.fog;
  if (fog instanceof THREE.Fog) {
    fog.near = dist * 2.4;
    fog.far = dist * 9;
  }
  api.grid.position.y = box.min.y - Math.max(6, (box.max.y - box.min.y) * 0.08);
  api.grid.scale.setScalar(Math.max(0.85, Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 180));
  api.controls.update();
}

export function Viewport() {
  const mount = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    primary: THREE.Group;
    mate: THREE.Group;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    grid: THREE.GridHelper;
  } | null>(null);
  const userOrbit = useRef(false);
  const [status, setStatus] = useState("Preparing solids");
  const [error, setError] = useState<string | null>(null);
  const [tris, setTris] = useState(0);
  const bench = useBench();

  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x101214, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x101214, 140, 520);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.2, 2000);
    camera.position.set(90, 58, 120);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(0, 0, 8);
    controls.addEventListener("start", () => {
      userOrbit.current = true;
    });

    // Neutral CAD lighting that follows the view: the lights ride on the camera.
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6b7280, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(0.6, 0.8, 1);
    const fill = new THREE.DirectionalLight(0xffffff, 0.6);
    fill.position.set(-0.8, -0.3, 0.6);
    camera.add(key, fill);
    scene.add(camera);
    const grid = new THREE.GridHelper(220, 22, 0x2a3034, 0x1c2124);
    grid.position.y = -28;
    scene.add(grid);

    const primary = new THREE.Group();
    const mate = new THREE.Group();
    scene.add(primary);
    scene.add(mate);
    sceneRef.current = { scene, primary, mate, camera, controls, grid };

    const resize = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    let frame = 0;
    const loop = () => {
      controls.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const api = sceneRef.current;
    if (!api) return;
    api.mate.visible = bench.showMate;
    const spread = bench.explode * 26;
    api.mate.position.z = 0.5 + spread;
    api.primary.position.z = -spread * 0.15;
    const nudge = (group: THREE.Group, sign: number) => {
      group.children.forEach((child) => {
        const role = child.userData.role as string;
        const local =
          role === "backshell" ? -16 : role === "insert" ? -7 : role === "nut" ? 9 : role === "jamnut" ? -8 : role === "panel" ? -18 : 0;
        child.position.z = bench.explode * local * sign;
      });
    };
    nudge(api.primary, 1);
    nudge(api.mate, 1);
    if (!userOrbit.current) framePair(api);
  }, [bench.explode, bench.showMate]);

  useEffect(() => {
    let cancel = false;
    const timer = window.setTimeout(async () => {
      const api = sceneRef.current;
      if (!api) return;
      setStatus("Generating solids");
      setError(null);
      try {
        const finish = bench.finish;
        const pn = partNumber({
          style: bench.style,
          finish,
          size: bench.size,
          arrangement: bench.arrangementId,
          gender: bench.gender,
          keying: bench.keying,
        });
        const mateStyle = bench.style === "plug" ? bench.mateStyle : "plug";
        const mateGender = bench.gender === "P" ? "S" : "P";
        const matePn = partNumber({
          style: mateStyle,
          finish,
          size: bench.size,
          arrangement: bench.arrangementId,
          gender: mateGender,
          keying: bench.keying,
        });
        const common = {
          size: bench.size,
          arrangementId: bench.arrangementId,
          keying: bench.keying,
          clearance: bench.clearance,
          printedPins: bench.printedPins,
          slotted: bench.slotted,
        };
        const epoch = nextPreviewEpoch();
        const [a, b] = await Promise.all([
          previewConnector({
            ...common,
            style: bench.style,
            gender: bench.gender,
            backshell: bench.backshell,
            cableDiameter: bench.cableDiameter,
            panel: bench.showPanel && bench.style !== "plug",
            pn,
          }, epoch),
          bench.showMate
            ? previewConnector({
                ...common,
                style: mateStyle,
                gender: mateGender,
                backshell: bench.mateBackshell,
                cableDiameter: bench.mateCableDiameter,
                panel: false,
                pn: matePn,
              }, epoch)
            : Promise.resolve(null),
        ]);
        if (cancel) return;
        const shellColor = new THREE.Color(FINISHES.find((f) => f.id === finish)?.color ?? "#8d9070");
        const fill = (group: THREE.Group, parts: MeshPart[], mateSide: boolean) => {
          for (const child of [...group.children]) {
            disposePart(child);
            group.remove(child);
          }
          for (const part of parts) {
            const color = new THREE.Color(ROLE_COLOR[part.id] ?? CAD_METAL);
            // The finish class still tells the shells apart, as a light tint of the CAD gray-blue.
            if (part.id === "shell") color.lerp(shellColor, 0.3);
            if (mateSide && part.id === "shell") color.offsetHSL(0, 0, -0.06);
            group.add(cadPart(part, color));
          }
        };
        fill(api.primary, a, false);
        api.mate.rotation.set(0, Math.PI, 0);
        if (b) fill(api.mate, b, true);
        else {
          for (const child of [...api.mate.children]) {
            disposePart(child);
            api.mate.remove(child);
          }
        }
        const spread = bench.explode * 26;
        api.mate.position.z = 0.5 + spread;
        api.primary.position.z = -spread * 0.15;
        const nudge = (group: THREE.Group) => {
          group.children.forEach((child) => {
            const role = child.userData.role as string;
            const local =
              role === "backshell"
                ? -16
                : role === "insert"
                  ? -7
                  : role === "nut"
                    ? 9
                    : role === "jamnut"
                      ? -8
                      : role === "panel"
                        ? -18
                        : 0;
            child.position.z = bench.explode * local;
          });
        };
        nudge(api.primary);
        nudge(api.mate);
        const triCount =
          a.reduce((s, p) => s + p.indices.length / 3, 0) +
          (b?.reduce((s, p) => s + p.indices.length / 3, 0) ?? 0);
        setTris(triCount);
        setStatus("Ready");
        api.mate.visible = bench.showMate;
        userOrbit.current = false;
        framePair(api);
      } catch (err) {
        if (cancel || (err instanceof Error && err.name === "AbortError")) return;
        setError(err instanceof Error ? err.message : "Could not build the solid");
        setStatus("Build failed");
      }
    }, 160);
    return () => {
      cancel = true;
      window.clearTimeout(timer);
      cancelPreview();
    };
  }, [
    bench.style,
    bench.size,
    bench.arrangementId,
    bench.gender,
    bench.keying,
    bench.finish,
    bench.backshell,
    bench.mateStyle,
    bench.mateBackshell,
    bench.cableDiameter,
    bench.mateCableDiameter,
    bench.clearance,
    bench.slotted,
    bench.printedPins,
    bench.showPanel,
    bench.showMate,
  ]);

  return (
    <div className="viewport-frame">
      <div ref={mount} className="viewport-canvas" />
      <div className="viewport-hud">
        <span>{status}</span>
        {tris > 0 ? <span className="hud-dim">{Math.round(tris).toLocaleString()} tris</span> : null}
      </div>
      {error ? <p className="viewport-error">{error}</p> : null}
    </div>
  );
}
