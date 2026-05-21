import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import * as THREE from "three";
import Scene3D from "../components/Scene3D";

// Class indices (must match COMMAND_CLASSES in app.py order)
const LABELS = [
    "move_forward", "move_backward",
    "turn_left", "turn_right",
    "jump"
];

const API_BASE = "http://localhost:5000";

export default function SignalControl() {
    const BALL_HEIGHT = 9;
    const targetPosRef = useRef(new THREE.Vector3(0, BALL_HEIGHT, 0));

    // State for Dashboard
    const [isStreaming, setIsStreaming] = useState(false);
    const [currentLabel, setCurrentLabel] = useState("Waiting...");
    const [confidence, setConfidence] = useState(0);
    const [probs, setProbs] = useState([]);
    const [signalImage, setSignalImage] = useState(null);

    // Ref for EventSource to clean it up
    const eventSourceRef = useRef(null);

    const moveObject = (label) => {
        let STEP = 4.0; // "More space" - increased from 0.8

        switch (label) {
            case "move_forward":
                targetPosRef.current.z -= STEP;
                break;
            case "move_backward":
                targetPosRef.current.z += STEP;
                break;
            case "turn_left":
                targetPosRef.current.x -= STEP;
                break;
            case "turn_right":
                targetPosRef.current.x += STEP;
                break;
            case "jump":
                targetPosRef.current.y = BALL_HEIGHT + 8; // Higher jump
                setTimeout(() => { targetPosRef.current.y = BALL_HEIGHT; }, 800);
                break;
            default:
                break;
        }
    };

    const startStream = () => {
        if (isStreaming) return;
        setIsStreaming(true);

        const es = new EventSource(`${API_BASE}/sequence`);
        eventSourceRef.current = es;

        es.onmessage = (event) => {
            const data = JSON.parse(event.data);
            // Data: { label, confidence, image_b64, probs }

            setCurrentLabel(data.label);
            setConfidence(data.confidence);
            setProbs(data.probs || []);
            setSignalImage(`data:image/png;base64,${data.image_b64}`);

            moveObject(data.label);
        };

        es.onerror = (err) => {
            console.error("EventSource failed:", err);
            // Do not stop automatically on minor errors, but maybe on hard fail
            // stopStream(); 
        };
    };

    const stopStream = () => {
        if (eventSourceRef.current) {
            eventSourceRef.current.close();
            eventSourceRef.current = null;
        }
        setIsStreaming(false);
        setCurrentLabel("Stopped");
    };

    const handleUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Preview
        const reader = new FileReader();
        reader.onload = (evt) => {
            setSignalImage(evt.target.result);
        };
        reader.readAsDataURL(file);

        // Upload and Predict
        const formData = new FormData();
        formData.append("file", file);

        try {
            const res = await axios.post(`${API_BASE}/api/predict`, formData, {
                headers: { "Content-Type": "multipart/form-data" }
            });
            const data = res.data;
            setCurrentLabel(data.label);
            setConfidence(data.confidence);
            setProbs(data.probs || []);

            // Move object based on prediction
            moveObject(data.label);
        } catch (err) {
            console.error("Upload failed:", err);
            setCurrentLabel("Error");
        }
    };

    // Cleanup on unmount
    useEffect(() => {
        return () => stopStream();
    }, []);

    // Top 5 probs for chart
    const topProbs = probs
        .map((p, i) => ({ label: LABELS[i] || `Class ${i}`, value: p }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 5);

    return (
        <>
            <div style={{
                position: "absolute",
                top: 0,
                right: 0,
                width: "350px",
                height: "100vh",
                background: "rgba(20, 20, 20, 0.95)", // Dark professional look
                borderLeft: "1px solid #444",
                color: "#e0e0e0",
                display: "flex",
                flexDirection: "column",
                zIndex: 500,
                boxShadow: "-5px 0 15px rgba(0,0,0,0.5)",
                fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
            }}>
                {/* Header */}
                <div style={{ padding: "20px", borderBottom: "1px solid #333", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h2 style={{ margin: 0, fontSize: "1.2rem", color: "#61dafb" }}>Signal Dashboard</h2>
                    <div style={{ fontSize: "0.8rem", color: isStreaming ? "#4caf50" : "#ef5350" }}>
                        {isStreaming ? "● LIVE" : "● OFFLINE"}
                    </div>
                </div>

                {/* Live Feed */}
                <div style={{ padding: "20px", textAlign: "center", background: "#000" }}>
                    {signalImage ? (
                        <img src={signalImage} alt="Live Signal" style={{ width: "100%", borderRadius: "4px", border: "1px solid #333" }} />
                    ) : (
                        <div style={{ height: "120px", display: "flex", alignItems: "center", justifyContent: "center", color: "#666" }}>
                            No Signal Feed
                        </div>
                    )}
                </div>

                {/* Prediction Box */}
                <div style={{ padding: "10px 20px" }}>
                    <div style={{ fontSize: "0.9rem", color: "#888", marginBottom: "5px" }}>Current Prediction</div>
                    <div style={{ fontSize: "1.8rem", fontWeight: "bold", color: "#fff" }}>{currentLabel}</div>
                    <div style={{ fontSize: "0.9rem", color: "#4caf50" }}>Confidence: {(confidence * 100).toFixed(1)}%</div>
                </div>

                {/* Analytics Chart */}
                <div style={{ flex: 1, padding: "20px", overflowY: "auto" }}>
                    <div style={{ fontSize: "0.9rem", color: "#888", marginBottom: "15px" }}>Real-time Analysis</div>
                    {topProbs.map((item, idx) => (
                        <div key={idx} style={{ marginBottom: "12px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", marginBottom: "4px" }}>
                                <span>{item.label}</span>
                                <span>{(item.value * 100).toFixed(1)}%</span>
                            </div>
                            <div style={{ height: "6px", background: "#333", borderRadius: "3px", overflow: "hidden" }}>
                                <div style={{
                                    width: `${item.value * 100}%`,
                                    height: "100%",
                                    background: idx === 0 ? "#61dafb" : "#444",
                                    transition: "width 0.2s ease"
                                }} />
                            </div>
                        </div>
                    ))}
                </div>

                {/* Controls */}
                <div style={{ padding: "20px", borderTop: "1px solid #333" }}>
                    {!isStreaming ? (
                        <button
                            onClick={startStream}
                            style={{
                                width: "100%", padding: "12px", background: "#4caf50", color: "white",
                                border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold", fontSize: "1rem"
                            }}
                        >
                            Start Real-time Analysis
                        </button>
                    ) : (
                        <button
                            onClick={stopStream}
                            style={{
                                width: "100%", padding: "12px", background: "#ef5350", color: "white",
                                border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold", fontSize: "1rem"
                            }}
                        >
                            Stop Analysis
                        </button>
                    )}

                    {/* Upload Control */}
                    <div style={{ marginTop: "10px", display: "flex", gap: "10px" }}>
                        <button
                            onClick={() => document.getElementById('wave-upload').click()}
                            style={{
                                width: "100%", padding: "12px", background: "#444", color: "#ccc",
                                border: "1px solid #555", borderRadius: "6px", cursor: "pointer", fontSize: "0.9rem"
                            }}
                        >
                            📂 Upload Photo
                        </button>
                        <input
                            type="file"
                            id="wave-upload"
                            style={{ display: "none" }}
                            accept="image/*"
                            onChange={handleUpload}
                        />
                    </div>
                </div>
            </div>

            <Scene3D targetPosRef={targetPosRef} showUI={false} />
        </>
    );
}
