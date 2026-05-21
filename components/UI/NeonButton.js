import React from "react";

export default function NeonButton({ children, onClick, variant = "primary", style = {}, className = "" }) {
    const isPrimary = variant === "primary";
    const color = isPrimary ? "var(--accent-primary)" : "var(--accent-secondary)";

    const baseStyle = {
        background: "transparent",
        color: color,
        border: `1px solid ${color}`,
        padding: "12px 24px",
        borderRadius: "8px",
        fontSize: "1rem",
        fontWeight: "600",
        cursor: "pointer",
        boxShadow: `0 0 5px ${color}40`, // 40 is hex opacity
        transition: "all 0.2s ease",
        textTransform: "uppercase",
        letterSpacing: "1px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "10px",
        ...style
    };

    const handleMouseEnter = (e) => {
        e.target.style.background = color;
        e.target.style.color = "#000";
        e.target.style.boxShadow = `0 0 20px ${color}80`;
    };

    const handleMouseLeave = (e) => {
        e.target.style.background = "transparent";
        e.target.style.color = color;
        e.target.style.boxShadow = `0 0 5px ${color}40`;
    };

    return (
        <button
            className={className}
            onClick={onClick}
            style={baseStyle}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
        >
            {children}
        </button>
    );
}
