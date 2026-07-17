import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { rgbToBytes, type LightField, type RgbFrame } from "../../index.ts";

export const CubeView = ({
  field,
  frame,
}: {
  field: LightField;
  frame: RgbFrame;
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const spheresRef = useRef<Map<string, THREE.Mesh>>(new Map());

  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#101115");

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(5, 4.5, 6);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    const group = new THREE.Group();
    scene.add(group);

    const ambient = new THREE.AmbientLight("#ffffff", 0.55);
    scene.add(ambient);

    const key = new THREE.DirectionalLight("#ffffff", 1.4);
    key.position.set(4, 6, 5);
    scene.add(key);

    const nodeMaterial = new THREE.MeshStandardMaterial({
      color: "#111111",
      emissive: "#000000",
      roughness: 0.34,
      metalness: 0.05,
    });
    const geometry = new THREE.SphereGeometry(0.12, 24, 16);
    const nextSpheres = new Map<string, THREE.Mesh>();
    const center = centerFor(field);

    for (const node of field.nodes) {
      const mesh = new THREE.Mesh(geometry, nodeMaterial.clone());
      mesh.position.set(
        node.position.x - center.x,
        node.position.y - center.y,
        node.position.z - center.z,
      );
      group.add(mesh);
      nextSpheres.set(node.id, mesh);
    }

    spheresRef.current = nextSpheres;

    const grid = new THREE.Box3().setFromObject(group);
    const helper = new THREE.Box3Helper(grid, new THREE.Color("#59606b"));
    scene.add(helper);

    const resizeObserver = new ResizeObserver(() => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    });
    resizeObserver.observe(container);

    let animationFrameId = 0;

    const render = () => {
      controls.update();
      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      controls.dispose();
      geometry.dispose();
      for (const mesh of nextSpheres.values()) {
        const material = mesh.material;
        if (Array.isArray(material)) {
          material.forEach((entry) => entry.dispose());
        } else {
          material.dispose();
        }
      }
      renderer.dispose();
      renderer.domElement.remove();
      spheresRef.current = new Map();
    };
  }, [field]);

  useEffect(() => {
    for (const node of frame.nodes) {
      const sphere = spheresRef.current.get(node.nodeId);

      if (!sphere) {
        continue;
      }

      const [r, g, b] = rgbToBytes(node.rgb);
      const color = new THREE.Color(`rgb(${r}, ${g}, ${b})`);
      const material = sphere.material as THREE.MeshStandardMaterial;
      material.color = color;
      material.emissive = color;
      material.emissiveIntensity = 1.6;
    }
  }, [frame]);

  return <div className="cube-view" ref={containerRef} />;
};

const centerFor = (field: LightField) => {
  if (field.topology.kind === "line1d") {
    return { x: (field.topology.length - 1) / 2, y: 0, z: 0 };
  }

  return {
    x: (field.topology.width - 1) / 2,
    y: (field.topology.height - 1) / 2,
    z: (field.topology.depth - 1) / 2,
  };
};
