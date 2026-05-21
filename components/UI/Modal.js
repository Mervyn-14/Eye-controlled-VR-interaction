import React from "react";
import GlassCard from "./GlassCard";
import NeonButton from "./NeonButton";

export default function Modal({ isOpen, onClose, title, children }) {
    if (!isOpen) return null;

    return (
        <div style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.8)",
            backdropFilter: "blur(5px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            animation: "fadeIn 0.2s ease-out"
        }}>
            <GlassCard style={{ minWidth: "400px", maxWidth: "90%", padding: "30px", border: "1px solid var(--accent-primary)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                    <h2 className="text-gradient" style={{ margin: 0, fontSize: "1.8rem" }}>{title}</h2>
                    <button
                        onClick={onClose}
                        style={{
                            background: "none",
                            border: "none",
                            color: "#fff",
                            fontSize: "1.5rem",
                            cursor: "pointer"
                        }}
                    >
                        &times;
                    </button>
                </div>
                <div style={{ marginBottom: "30px" }}>
                    {children}
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <NeonButton onClick={onClose} variant="secondary">Close</NeonButton>
                </div>
            </GlassCard>
        </div>
    );
}
