import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { FaceMesh } from "@mediapipe/face_mesh";
import { Camera } from "@mediapipe/camera_utils";
import Scene3D from "../components/Scene3D";
import GlassCard from "../components/UI/GlassCard";
import NeonButton from "../components/UI/NeonButton";
import Modal from "../components/UI/Modal";

export default function EyeballControl() {
    // --- PHYSICS & SCENE REFS ---
    const targetPosRef = useRef(new THREE.Vector3(0, 9, 0));
    const velocityRef = useRef(new THREE.Vector3(0, 0, 0));
    const cursorRef = useRef(null);
    const inputActiveRef = useRef(false); // Track input state for braking
    const BALL_HEIGHT = 9;

    // DYNAMIC FRICTION SETTINGS
    const FRICTION_GLIDE = 0.92; // Smooth movement when looking around
    const FRICTION_BRAKE = 0.60; // Hard braking when looking center

    // --- STATE ---
    const [isCalibrating, setIsCalibrating] = useState(false);
    const [calibrationStep, setCalibrationStep] = useState(0);
    const [showSettings, setShowSettings] = useState(false);
    const [videoReady, setVideoReady] = useState(false);

    // --- SETTINGS (RETAINED MEGA VERTICAL BOOST) ---
    const [settings, setSettings] = useState({
        sensitivityX: 8.0,
        sensitivityY: 25.0,
        smoothing: 0.1,
        invertX: true,
        invertY: false,
        deadzoneX: 0.005,
        deadzoneY: 0.002,
        showDebug: true,
        enableHeadAssist: false
    });

    const settingsRef = useRef(settings);
    useEffect(() => { settingsRef.current = settings; }, [settings]);

    // --- CALIBRATION DATA ---
    const calibRef = useRef({
        center: { x: 0, y: 0 },
        rangeX: { min: -0.04, max: 0.04 },
        rangeY: { min: -0.015, max: 0.015 }
    });

    const smoothedGaze = useRef({ x: 0, y: 0 });
    const frameCount = useRef(0);

    // --- PHYSICS LOOP ---
    useEffect(() => {
        let animationFrameId;
        const updatePhysics = () => {
            // Apply Dynamic Friction
            const friction = inputActiveRef.current ? FRICTION_GLIDE : FRICTION_BRAKE;
            velocityRef.current.multiplyScalar(friction);

            if (velocityRef.current.lengthSq() < 0.001) velocityRef.current.set(0, 0, 0);
            targetPosRef.current.add(velocityRef.current);

            // Stadium Bounds (Expanded)
            targetPosRef.current.x = Math.max(-200, Math.min(200, targetPosRef.current.x));
            targetPosRef.current.z = Math.max(-200, Math.min(200, targetPosRef.current.z));

            if (Math.abs(targetPosRef.current.y - BALL_HEIGHT) > 0.1) {
                targetPosRef.current.y = targetPosRef.current.y * 0.9 + BALL_HEIGHT * 0.1;
            }

            animationFrameId = requestAnimationFrame(updatePhysics);
        };
        updatePhysics();
        return () => cancelAnimationFrame(animationFrameId);
    }, []);

    // --- KEYBOARD BRAKE (Spacebar) ---
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.code === "Space") {
                velocityRef.current.set(0, 0, 0); // Emergency Stop
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, []);

    const resetBall = () => {
        targetPosRef.current.set(0, 9, 0);
        velocityRef.current.set(0, 0, 0);
    };

    // --- TRACKING LOOP ---
    useEffect(() => {
        let isActive = true;
        const video = document.getElementById("input_video");
        const faceMesh = new FaceMesh({
            locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4/${file}`,
        });

        faceMesh.setOptions({
            maxNumFaces: 1,
            refineLandmarks: true,
            minDetectionConfidence: 0.7,
            minTrackingConfidence: 0.7,
        });

        faceMesh.onResults(results => {
            if (!isActive || !results.multiFaceLandmarks?.[0]) return;
            const lm = results.multiFaceLandmarks[0];

            // 1. GEOMETRIC VECTOR LOGIC 
            const getEyeVector = (innerI, outerI, irisI) => {
                const inner = lm[innerI];
                const outer = lm[outerI];
                const iris = lm[irisI];

                const centerX = (inner.x + outer.x) / 2;
                const centerY = (inner.y + outer.y) / 2;
                const width = Math.hypot(outer.x - inner.x, outer.y - inner.y);

                const dx = iris.x - centerX;
                const dy = iris.y - centerY;

                return { x: dx / width, y: dy / width };
            };

            const vecL = getEyeVector(33, 133, 468);
            const vecR = getEyeVector(362, 263, 473);

            const rawX = (vecL.x + vecR.x) / 2;
            const rawY = ((vecL.y + vecR.y) / 2) * 2.0;

            const curSettings = settingsRef.current;

            // 2. SMOOTHING
            const alpha = curSettings.smoothing;
            smoothedGaze.current.x = smoothedGaze.current.x * (1 - alpha) + rawX * alpha;
            smoothedGaze.current.y = smoothedGaze.current.y * (1 - alpha) + rawY * alpha;

            // 3. CALIBRATION / NORMALIZATION
            const cal = calibRef.current;
            const dx = smoothedGaze.current.x - cal.center.x;
            const dy = smoothedGaze.current.y - cal.center.y;

            let normX = 0;
            const rangeX_Max = cal.rangeX.max - cal.center.x || 0.04;
            const rangeX_Min = cal.center.x - cal.rangeX.min || 0.04;

            if (dx > 0) normX = dx / rangeX_Max;
            else normX = dx / rangeX_Min;

            let normY = 0;
            const rangeY_Max = cal.rangeY.max - cal.center.y || 0.015;
            const rangeY_Min = cal.center.y - cal.rangeY.min || 0.015;

            if (dy > 0) normY = dy / rangeY_Max;
            else normY = dy / rangeY_Min;

            normX = Math.max(-1, Math.min(1, normX));
            normY = Math.max(-1, Math.min(1, normY));

            // 4. CURSOR UPDATE
            if (cursorRef.current && curSettings.showDebug && !isCalibrating && !showSettings) {
                const screenX = (normX * 0.5 + 0.5) * 100;
                const screenY = (normY * 0.5 + 0.5) * 100;
                cursorRef.current.style.transform = `translate3d(${screenX}vw, ${screenY}vh, 0) translate(-50%, -50%)`;
            }

            // 5. PHYSICS MOVEMENT
            if (!isCalibrating && !showSettings) {
                let moveX = 0, moveZ = 0;
                let hasInput = false;

                if (Math.abs(normX) > curSettings.deadzoneX) {
                    moveX = normX * curSettings.sensitivityX;
                    if (curSettings.invertX) moveX *= -1;
                    hasInput = true;
                }

                // SMART VERTICAL ZONES - HIGH SENSITIVITY
                // Top Screen (Negative Y) -> Move Forward (Negative Z)
                // Threshold reduced to 0.15 (very easy to trigger)
                if (normY < -0.15) {
                    moveZ = -2.5 * curSettings.sensitivityY * Math.abs(normY); // Super Boosted forward
                    hasInput = true;
                }
                // Bottom Screen (Positive Y) -> Move Backward (Positive Z)
                else if (normY > 0.15) {
                    moveZ = 2.0 * curSettings.sensitivityY * normY; // Boosted backward
                    hasInput = true;
                }
                // Center -> Deadzone (No Z movement)

                if (curSettings.invertY) moveZ *= -1; // Respect invert setting if still needed

                inputActiveRef.current = hasInput; // Signal Physics Loop
                velocityRef.current.x += moveX * 0.2;
                velocityRef.current.z += moveZ * 0.2;
            } else {
                inputActiveRef.current = false;
            }
        });

        const camera = new Camera(video, {
            onFrame: async () => {
                if (!isActive) return;
                try {
                    await faceMesh.send({ image: video });
                    if (!videoReady && isActive) setVideoReady(true);
                } catch (e) {
                    if (isActive) console.error("MediaPipe Error:", e);
                }
            },
            width: 640,
            height: 480
        });
        camera.start();

        return () => {
            isActive = false;
            camera.stop();
            faceMesh.close();
        };
    }, [isCalibrating, showSettings]);

    const startCalibration = () => {
        setIsCalibrating(true);
        setCalibrationStep(1);
        setShowSettings(false);
    };

    const captureCalibration = () => {
        const cx = smoothedGaze.current.x;
        const cy = smoothedGaze.current.y;

        switch (calibrationStep) {
            case 1:
                calibRef.current.center = { x: cx, y: cy };
                setCalibrationStep(2);
                break;
            case 2:
                calibRef.current.rangeX.min = cx;
                setCalibrationStep(3);
                break;
            case 3:
                calibRef.current.rangeX.max = cx;
                setCalibrationStep(4);
                break;
            case 4:
                calibRef.current.rangeY.min = cy;
                setCalibrationStep(5);
                break;
            case 5:
                calibRef.current.rangeY.max = cy;
                setIsCalibrating(false);
                setCalibrationStep(0);
                alert("Vector Calibration Complete.");
                break;
            default: break;
        }
    };

    const getCalibrationInstruction = () => {
        switch (calibrationStep) {
            case 1: return "Look at CENTER";
            case 2: return "Look LEFT";
            case 3: return "Look RIGHT";
            case 4: return "Look UP";
            case 5: return "Look DOWN";
            default: return "";
        }
    };

    return (
        <>
            <video id="input_video" autoPlay muted playsInline style={{ position: "absolute", bottom: 20, right: 20, width: "200px", borderRadius: "12px", transform: "scaleX(-1)", border: "2px solid var(--accent-primary)", opacity: 0.8, zIndex: 50 }} />

            <div style={{ position: "absolute", top: 20, left: 20, zIndex: 100 }}>
                <GlassCard>
                    <h3 style={{ margin: "0 0 10px 0", color: "var(--accent-primary)" }}>CONTROL MODULE</h3>
                    <div style={{ fontSize: "0.9rem", color: "#ccc", marginBottom: "15px" }}>Status: <span style={{ color: "#0f0" }}>ONLINE</span></div>
                    <div style={{ display: "flex", gap: "10px" }}>
                        <NeonButton onClick={() => setShowSettings(true)} style={{ fontSize: "0.8rem", padding: "8px 16px" }}>⚙️ Settings</NeonButton>
                        <NeonButton onClick={resetBall} variant="secondary" style={{ fontSize: "0.8rem", padding: "8px 16px" }}>↺ Reset</NeonButton>
                    </div>
                    <div style={{ marginTop: "10px", fontSize: "0.8rem", color: "#aaa" }}>
                        Press <span style={{ color: "var(--accent-secondary)", border: "1px solid var(--accent-secondary)", padding: "0 4px", borderRadius: "4px" }}>SPACE</span> to Brake
                    </div>
                </GlassCard>
            </div>

            {isCalibrating && (
                <div style={{ position: "absolute", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.8)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                    <h1 className="text-gradient" style={{ fontSize: "3rem", marginBottom: "20px" }}>{getCalibrationInstruction()}</h1>
                    {calibrationStep === 1 && <div style={{ width: 20, height: 20, background: "red", borderRadius: "50%" }} />}
                    <NeonButton onClick={captureCalibration} style={{ marginTop: "50px", fontSize: "1.5rem" }}>CAPTURE</NeonButton>
                </div>
            )}

            <Modal isOpen={showSettings} onClose={() => setShowSettings(false)} title="Vector Engine Config">
                <div style={{ display: "grid", gap: "15px" }}>
                    <div>
                        <label>Smoothing ({settings.smoothing})</label>
                        <input type="range" min="0.01" max="0.5" step="0.01" value={settings.smoothing} onChange={(e) => setSettings({ ...settings, smoothing: parseFloat(e.target.value) })} style={{ width: "100%" }} />
                    </div>
                    <div>
                        <label>XY Gain ({settings.sensitivityX})</label>
                        <input type="range" min="1.0" max="25.0" step="0.5" value={settings.sensitivityX} onChange={(e) => setSettings({ ...settings, sensitivityX: parseFloat(e.target.value), sensitivityY: parseFloat(e.target.value) })} style={{ width: "100%" }} />
                    </div>
                    <div style={{ display: "flex", gap: "10px" }}>
                        <label><input type="checkbox" checked={settings.invertX} onChange={(e) => setSettings({ ...settings, invertX: e.target.checked })} /> Invert X</label>
                        <label><input type="checkbox" checked={settings.invertY} onChange={(e) => setSettings({ ...settings, invertY: e.target.checked })} /> Invert Y</label>
                    </div>
                    <div style={{ marginTop: "20px" }}>
                        <NeonButton onClick={startCalibration} variant="secondary" style={{ width: "100%" }}>Recalibrate Vectors</NeonButton>
                    </div>
                </div>
            </Modal>

            <div ref={cursorRef} style={{ position: "fixed", top: 0, left: 0, width: "40px", height: "40px", border: "3px solid #00f0ff", borderRadius: "50%", pointerEvents: "none", zIndex: 9999, transition: "transform 0.05s linear", boxShadow: "0 0 20px #00f0ff", display: (settings.showDebug && !isCalibrating) ? "block" : "none" }}>
                <div style={{ width: "4px", height: "4px", background: "white", borderRadius: "50%", position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)" }} />
            </div>

            {/* Smart Zones Visual Overlay - Adjusted for High Sensitivity */}
            {!isCalibrating && !showSettings && (
                <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 40 }}>
                    {/* Forward Zone Line - 42% from top */}
                    <div style={{ position: "absolute", top: "42%", left: 0, right: 0, borderTop: "1px dashed rgba(0, 255, 0, 0.3)" }}>
                        <div style={{ position: "absolute", top: -20, left: 20, color: "rgba(0, 255, 0, 0.5)", fontSize: "0.8rem" }}>FORWARD ZONE (LOOK UP SLIGHTLY)</div>
                    </div>
                    {/* Backward Zone Line - 58% from top */}
                    <div style={{ position: "absolute", top: "58%", left: 0, right: 0, borderTop: "1px dashed rgba(255, 0, 0, 0.3)" }}>
                        <div style={{ position: "absolute", top: 5, left: 20, color: "rgba(255, 0, 0, 0.5)", fontSize: "0.8rem" }}>BACKWARD ZONE (LOOK DOWN SLIGHTLY)</div>
                    </div>
                </div>
            )}

            <Scene3D targetPosRef={targetPosRef} showUI={false} />
        </>
    );
}
