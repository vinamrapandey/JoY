import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { BYOK_STORAGE_KEY, exportEntries, getStoredByokKeys } from "../api";
import { Check, Download, Key, LogOut, Shield, Sliders, X } from "lucide-react";

export default function SettingsModal({ onClose }) {
    const [tab, setTab] = useState("byok");
    const [exporting, setExporting] = useState(false);
    const [apiKeys, setApiKeys] = useState(() => getStoredByokKeys());
    const [savedKeys, setSavedKeys] = useState(false);
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const saveKeys = () => {
        localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(apiKeys));
        setSavedKeys(true);
        setTimeout(() => setSavedKeys(false), 2000);
    };

    const handleExport = async (format) => {
        setExporting(true);
        try {
            const blob = await exportEntries(format);
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = format === "markdown" ? "joy-journal-export.md" : "joy-journal-export.json";
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        } finally {
            setExporting(false);
        }
    };

    const overlay = {
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.4)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
    };

    const modal = {
        background: "var(--bg, #f5f4f1)",
        borderRadius: 20,
        width: "92%",
        maxWidth: 660,
        minHeight: 420,
        boxShadow: "0 24px 60px rgba(0,0,0,0.15)",
        display: "flex",
        overflow: "hidden",
    };

    const navBtn = (active) => ({
        display: "flex",
        alignItems: "center",
        gap: 12,
        width: "100%",
        padding: "10px 14px",
        border: "none",
        borderRadius: 12,
        cursor: "pointer",
        fontSize: 13,
        fontWeight: 500,
        background: active ? "var(--accent-light)" : "transparent",
        color: active ? "var(--accent)" : "var(--text-muted)",
        marginBottom: 6,
    });

    const inputStyle = {
        width: "100%",
        padding: "9px 12px",
        border: "1px solid var(--border)",
        borderRadius: 10,
        fontSize: 13,
        background: "#fafafa",
    };

    const labelStyle = {
        fontSize: 11,
        fontWeight: 700,
        display: "block",
        marginBottom: 5,
        color: "var(--text-muted)",
        textTransform: "uppercase",
    };

    return (
        <div style={overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="settings-modal" style={modal}>
                <div
                    className="settings-sidebar"
                    style={{
                        width: 210,
                        padding: 24,
                        borderRight: "1px solid var(--border)",
                        display: "flex",
                        flexDirection: "column",
                    }}
                >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
                        <span style={{ fontSize: 14, fontWeight: 700 }}>Settings</span>
                        <button
                            onClick={onClose}
                            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <button style={navBtn(tab === "byok")} onClick={() => setTab("byok")}>
                        <Key size={17} /> AI Keys (BYOK)
                    </button>
                    <button style={navBtn(tab === "privacy")} onClick={() => setTab("privacy")}>
                        <Shield size={17} /> Privacy & Data
                    </button>
                    <button
                        style={navBtn(false)}
                        onClick={() => {
                            onClose();
                            navigate("/onboarding");
                        }}
                    >
                        <Sliders size={17} /> Journaling Profile
                    </button>

                    <div style={{ marginTop: "auto" }}>
                        <button
                            onClick={async () => {
                                await logout();
                                onClose();
                            }}
                            style={{ ...navBtn(false), color: "#EF4444" }}
                        >
                            <LogOut size={17} /> Sign Out
                        </button>
                    </div>
                </div>

                <div className="settings-content" style={{ flex: 1, padding: 28, background: "var(--card-bg, #fff)", overflowY: "auto" }}>
                    {tab === "byok" ? (
                        <div>
                            <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 6 }}>Bring Your Own Key (BYOK)</h3>
                            <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 18, lineHeight: 1.5 }}>
                                Keys stay in your browser’s <code>localStorage</code> and are sent only when you trigger an opt-in AI feature (never stored in the journal database).
                            </p>

                            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                <div>
                                    <label style={labelStyle}>Groq API Key (Fast LLM & Voice Whisper)</label>
                                    <input
                                        type="password"
                                        placeholder="gsk_..."
                                        value={apiKeys.groq || ""}
                                        onChange={(e) => setApiKeys((p) => ({ ...p, groq: e.target.value }))}
                                        style={inputStyle}
                                    />
                                </div>
                                <div>
                                    <label style={labelStyle}>Gemini API Key (LLM, Embeddings & Future Vision OCR)</label>
                                    <input
                                        type="password"
                                        placeholder="AIza..."
                                        value={apiKeys.gemini || ""}
                                        onChange={(e) => setApiKeys((p) => ({ ...p, gemini: e.target.value }))}
                                        style={inputStyle}
                                    />
                                </div>
                                <div>
                                    <label style={labelStyle}>OpenAI API Key (Optional LLM / Embeddings)</label>
                                    <input
                                        type="password"
                                        placeholder="sk-..."
                                        value={apiKeys.openai || ""}
                                        onChange={(e) => setApiKeys((p) => ({ ...p, openai: e.target.value }))}
                                        style={inputStyle}
                                    />
                                </div>
                                <div>
                                    <label style={labelStyle}>Jina AI Key (Optional Embeddings)</label>
                                    <input
                                        type="password"
                                        placeholder="jina_..."
                                        value={apiKeys.jina || ""}
                                        onChange={(e) => setApiKeys((p) => ({ ...p, jina: e.target.value }))}
                                        style={inputStyle}
                                    />
                                </div>
                                <div>
                                    <label style={labelStyle}>Sarvam AI Key (Optional Indic Fallback)</label>
                                    <input
                                        type="password"
                                        placeholder="sarvam key"
                                        value={apiKeys.sarvam || ""}
                                        onChange={(e) => setApiKeys((p) => ({ ...p, sarvam: e.target.value }))}
                                        style={inputStyle}
                                    />
                                </div>
                            </div>

                            <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 12 }}>
                                <button
                                    onClick={saveKeys}
                                    style={{
                                        padding: "9px 18px",
                                        borderRadius: 10,
                                        border: "none",
                                        background: "var(--accent)",
                                        color: "#fff",
                                        fontWeight: 600,
                                        fontSize: 13,
                                        cursor: "pointer",
                                    }}
                                >
                                    Save Keys Locally
                                </button>
                                {savedKeys && (
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, color: "#059669" }}>
                                        <Check size={15} /> Saved
                                    </span>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div>
                            <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 6 }}>Privacy & Your Data</h3>
                            <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 24, lineHeight: 1.5 }}>
                                Signed in as <strong>{user?.email}</strong>. Entries are private by default and never sent to external telemetry.
                            </p>

                            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 20 }}>
                                <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 12 }}>
                                    Export Your Journal
                                </div>
                                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                                    <button
                                        disabled={exporting}
                                        onClick={() => handleExport("markdown")}
                                        style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: 8,
                                            padding: "10px 16px",
                                            borderRadius: 10,
                                            border: "1px solid var(--border)",
                                            background: "#fff",
                                            cursor: "pointer",
                                            fontSize: 13,
                                            fontWeight: 500,
                                        }}
                                    >
                                        <Download size={15} /> Export Markdown
                                    </button>
                                    <button
                                        disabled={exporting}
                                        onClick={() => handleExport("json")}
                                        style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: 8,
                                            padding: "10px 16px",
                                            borderRadius: 10,
                                            border: "none",
                                            background: "var(--accent)",
                                            color: "#fff",
                                            cursor: "pointer",
                                            fontSize: 13,
                                            fontWeight: 500,
                                        }}
                                    >
                                        <Download size={15} /> Export JSON
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
