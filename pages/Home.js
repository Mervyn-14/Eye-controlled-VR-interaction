import React from "react";
import { Link } from "react-router-dom";
import GlassCard from "../components/UI/GlassCard";
import NeonButton from "../components/UI/NeonButton";

export default function Home() {
    return (
        <div style={{
            height: "100vh",
            width: "100vw",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "radial-gradient(circle at center, #1a1a2e 0%, #000000 100%)",
            position: "relative"
        }}>
            {/* Background Particles/Glow */}
            <div style={{
                position: "absolute",
                width: "600px",
                height: "600px",
                background: "radial-gradient(circle, rgba(0,240,255,0.1) 0%, rgba(0,0,0,0) 70%)",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                pointerEvents: "none"
            }} />

            <GlassCard style={{ textAlign: "center", width: "500px", border: "1px solid rgba(0,240,255,0.3)" }}>
                <h1 className="text-gradient" style={{ fontSize: "3.5rem", margin: "0 0 10px 0", letterSpacing: "2px" }}>
                    NEURO<span style={{ color: "#fff" }}>LINK</span>
                </h1>
                <p style={{ color: "var(--text-muted)", marginBottom: "40px", fontSize: "1.1rem" }}>
                    Advanced Gaze & Signal Interface
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                    <Link to="/eyeball" style={{ textDecoration: "none" }}>
                        <NeonButton style={{ width: "100%", padding: "18px", fontSize: "1.2rem" }}>
                            👁️ Initialize Gaze Control
                        </NeonButton>
                    </Link>

                    <Link to="/signal" style={{ textDecoration: "none" }}>
                        <NeonButton variant="secondary" style={{ width: "100%", padding: "18px", fontSize: "1.2rem" }}>
                            📶 Connect Signal Stream
                        </NeonButton>
                    </Link>
                </div>

                <div style={{ marginTop: "30px", fontSize: "0.8rem", color: "#555" }}>
                    SYSTEM V2.0 // READY
                </div>
            </GlassCard>
        </div>
    );
}
