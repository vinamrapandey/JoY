import { RefreshCw, SlidersHorizontal, Sparkles, X } from "lucide-react";

export default function PromptCard({
    prompt,
    loading = false,
    intensity = "reflective",
    availableMinutes = 5,
    aiEnabled = false,
    onSwap,
    onAiTailor,
    onChangePrefs,
    onDismiss,
}) {
    return (
        <div
            style={{
                background: "#FFFFFF",
                border: "1px solid var(--border)",
                borderLeft: "3px solid var(--accent)",
                borderRadius: 16,
                padding: "16px 18px",
                boxShadow: "var(--shadow-sm)",
            }}
        >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <span
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: "0.05em",
                        color: "var(--accent)",
                        textTransform: "uppercase",
                    }}
                >
                    <Sparkles size={13} />
                    {intensity} · {availableMinutes === 15 ? "15m+" : `${availableMinutes}m`}
                    {prompt?.source === "ai" ? " · Personalized" : ""}
                </span>

                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    {onSwap && (
                        <button
                            type="button"
                            disabled={loading}
                            onClick={onSwap}
                            className="joy-btn joy-btn--sm"
                            style={{ minHeight: 32, padding: "4px 10px" }}
                            title="Another prompt"
                        >
                            <RefreshCw size={12} /> Swap
                        </button>
                    )}
                    {aiEnabled && onAiTailor && (
                        <button
                            type="button"
                            disabled={loading}
                            onClick={onAiTailor}
                            className="joy-btn joy-btn--soft joy-btn--sm"
                            style={{ minHeight: 32, padding: "4px 10px" }}
                            title="Tailor with AI"
                        >
                            <Sparkles size={12} /> Tailor
                        </button>
                    )}
                    {onChangePrefs && (
                        <button
                            type="button"
                            onClick={onChangePrefs}
                            style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: 4 }}
                            title="Reflection preferences"
                            aria-label="Reflection preferences"
                        >
                            <SlidersHorizontal size={15} />
                        </button>
                    )}
                    {onDismiss && (
                        <button
                            type="button"
                            onClick={onDismiss}
                            style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: 4 }}
                            title="Hide prompt"
                            aria-label="Hide prompt"
                        >
                            <X size={15} />
                        </button>
                    )}
                </div>
            </div>

            <p
                className="joy-serif"
                style={{
                    fontSize: "1.18rem",
                    lineHeight: 1.5,
                    color: "var(--text-primary)",
                    fontWeight: 400,
                }}
            >
                {loading ? "Finding a thoughtful question for you..." : prompt?.text || "What feels most present for you today?"}
            </p>
        </div>
    );
}
