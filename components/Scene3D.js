import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";

export default function Scene3D({ targetPosRef, showUI = true }) {
  const mountRef = useRef(null);
  const [selectedName, setSelectedName] = useState("None");
  const selectedObjRef = useRef(null);

  // Scoring System
  const [scoreA, setScoreA] = useState(0);
  const [scoreB, setScoreB] = useState(0);
  const goalPosA = useRef(new THREE.Vector3(0, 0, -200)); // Default Goal A Position
  const goalPosB = useRef(new THREE.Vector3(0, 0, 200));  // Default Goal B Position
  const scoreCooldown = useRef(false); // Prevent instant multi-scoring

  // Field limits for clamping (Expanded)
  const FIELD_LIMIT_X = 40;
  const FIELD_LIMIT_Z = 40;

  useEffect(() => {
    const scene = new THREE.Scene();
    // CYBERPUNK BACKGROUND
    scene.background = new THREE.Color(0x050510);
    scene.fog = new THREE.FogExp2(0x050510, 0.02); // Fog for depth

    const camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      300
    );
    camera.position.set(0, 15, 25); // Higher angle for better view

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap; // Softer shadows
    mountRef.current.appendChild(renderer.domElement);

    // --- LIGHTING SETUP (HIGH VISIBILITY STUDIO) ---
    // 1. Hemisphere Light (Sky + Ground) - Base illumination
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2);
    hemiLight.position.set(0, 20, 0);
    scene.add(hemiLight);

    // 2. Directional Light (Sun-like) - Shadows and Definition
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(10, 20, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    scene.add(dirLight);

    // 3. Ambient Light - Soft fill
    const ambient = new THREE.AmbientLight(0x404040, 1.0); // Soft white light
    scene.add(ambient);

    // NO FOG (Clear view)
    scene.fog = null;

    // --- GRID HELPER (Subtle) ---
    const gridHelper = new THREE.GridHelper(100, 50, 0x00f0ff, 0x222222);
    gridHelper.position.y = -0.1; // Slightly below ground to avoid z-fighting
    scene.add(gridHelper);

    // Camera control
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;

    // Raycaster
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const onMouseClick = (event) => {
      mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(scene.children, true);

      if (intersects.length > 0) {
        const hit = intersects.find(hit => hit.object.name !== "S_S_0" && hit.object.type === "Mesh");
        if (!hit) return;

        const obj = hit.object;
        selectedObjRef.current = obj;
        setSelectedName(obj.name || "Unnamed Object");
        if (targetPosRef && targetPosRef.current) {
          targetPosRef.current.copy(obj.position);
        }
      }
    };

    window.addEventListener('click', onMouseClick);

    // Load Stadium GLB
    const loader = new GLTFLoader();
    loader.load("/environment.glb", gltf => {
      scene.add(gltf.scene);
      gltf.scene.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          // Optional: Add metallic material for reflection
          // o.material.roughness = 0.2;
          // o.material.metalness = 0.5;
        }
      });

      // Auto-select ball if found & Find Goals
      gltf.scene.traverse(child => {
        if (child.isMesh) {
          const name = child.name.toLowerCase();
          if (name.includes("ball")) {
            selectedObjRef.current = child;
            setSelectedName(child.name);
            if (targetPosRef && targetPosRef.current) {
              targetPosRef.current.copy(child.position);
            }
          }
          // Find Goal Posts (Flexible naming)
          if (child.name === "GoalPost_A" || name.includes("goal_a")) {
            goalPosA.current.copy(child.position);
            console.log("Found Goal A at", child.position);
          }
          if (child.name === "PostGoal_B" || name.includes("goal_b")) {
            goalPosB.current.copy(child.position);
            console.log("Found Goal B at", child.position);
          }
        }
      });
    });

    // main loop
    let animationId;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      if (controls) controls.update();

      if (selectedObjRef.current && targetPosRef && targetPosRef.current) {
        // Clamp logic
        targetPosRef.current.x = THREE.MathUtils.clamp(targetPosRef.current.x, -FIELD_LIMIT_X, FIELD_LIMIT_X);
        targetPosRef.current.z = THREE.MathUtils.clamp(targetPosRef.current.z, -FIELD_LIMIT_Z, FIELD_LIMIT_Z);

        // Interpolation (Smooth Lerp)
        selectedObjRef.current.position.lerp(targetPosRef.current, 0.1);

        // --- SCORE LOGIC ---
        if (!scoreCooldown.current) {
          const ballPos = selectedObjRef.current.position;
          const GOAL_RADIUS = 15.0; // Generous radius

          // Check Goal A
          if (ballPos.distanceTo(goalPosA.current) < GOAL_RADIUS) {
            setScoreA(s => s + 1);
            scoreCooldown.current = true;
            // Reset Ball Logic (After 1s)
            setTimeout(() => {
              targetPosRef.current.set(0, 5, 0); // Reset to center
              scoreCooldown.current = false;
            }, 1000);
          }
          // Check Goal B
          else if (ballPos.distanceTo(goalPosB.current) < GOAL_RADIUS) {
            setScoreB(s => s + 1);
            scoreCooldown.current = true;
            setTimeout(() => {
              targetPosRef.current.set(0, 5, 0);
              scoreCooldown.current = false;
            }, 1000);
          }
        }
      }
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('click', onMouseClick);
      window.removeEventListener('resize', handleResize);
      if (mountRef.current && renderer.domElement) {
        mountRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [targetPosRef]);

  return (
    <>
      {showUI && (
        <GlassCard style={{
          position: "absolute",
          top: 20,
          left: 20,
          zIndex: 100,
          padding: "10px 20px"
        }}>
          Selected: <span style={{ color: "var(--accent-primary)", fontWeight: "bold" }}>{selectedName}</span>
        </GlassCard>
      )}
      <div ref={mountRef} style={{ width: "100%", height: "100vh" }} />

      {/* Scoreboard Overlay */}
      <div style={{
        position: "absolute",
        top: 20,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 100,
        background: "rgba(0, 0, 0, 0.6)",
        padding: "10px 30px",
        borderRadius: "15px",
        border: "2px solid rgba(255, 255, 255, 0.2)",
        backdropFilter: "blur(10px)",
        color: "white",
        fontFamily: "monospace",
        fontSize: "1.5rem",
        fontWeight: "bold",
        display: "flex",
        gap: "40px",
        boxShadow: "0 4px 20px rgba(0,0,0,0.5)"
      }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "0.8rem", color: "#61dafb", marginBottom: "5px" }}>TEAM A</div>
          <div style={{ fontSize: "2rem", color: "#fff" }}>{scoreA}</div>
        </div>
        <div style={{ width: "2px", background: "rgba(255,255,255,0.2)" }}></div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "0.8rem", color: "#ef5350", marginBottom: "5px" }}>TEAM B</div>
          <div style={{ fontSize: "2rem", color: "#fff" }}>{scoreB}</div>
        </div>
      </div>
    </>
  );
}
