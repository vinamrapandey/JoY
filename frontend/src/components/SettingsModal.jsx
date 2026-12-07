import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
    API_URL_STORAGE_KEY,
    BYOK_STORAGE_KEY,
    exportEntries,
    getApiBaseUrl,
    getProfile,
    getStoredByokKeys,
    saveProfile,
} from "../api";
import { Check, Download, Key, LogOut, Shield, Sliders, X } from "lucide-react";

export default function SettingsModal({ onClose }) {
    const [tab, setTab] = useState("byok");
    const [exporting, setExporting] = useState(false);
    const [apiKeys, setApiKeys] = useState(() => getStoredByokKeys());
    const [apiUrl, setApiUrl] = useState(() => localStorage.getItem(API_URL_STORAGE_KEY) || getApiBaseUrl());
    const [savedKeys, setSavedKeys] = useState(false);

    // Inline Journaling Profile state
    const [profile, setProfile] = useState(null);
    const [avoidText, setAvoidText] = useState("");
    const [savingProfile, setSavingProfile] = useState(false);
    const [savedProfile, setSavedProfile] = useState(false);

    const { user, logout } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        getProfile()
            .then((p) => {
                setProfile(p);
                setAvoidText((p.topics_to_avoid || []).join(", "));
            })
            .catch(() => {});
    }, []);

    const saveKeys = () => {
        localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(apiKeys));
        if (apiUrl && apiUrl.trim()) {
            localStorage.setItem(API_URL_STORAGE_KEY, apiUrl.trim());
        } else {
            localStorage.removeItem(API_URL_STORAGE_KEY);
        }
        setSavedKeys(true);
        setTimeout(() => setSavedKeys(false), 2000);
    };

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        if (!profile) return;
        setSavingProfile(true);
        try {
            const updated = await saveProfile({
                life_goals: profile.life_goals || [],
                interests: profile.interests || [],
                preferred_prompt_style: profile.preferred_prompt_style || "reflective",
                default_intensity: profile.default_intensity || "reflective",
                topics_to_avoid: avoidText
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                ai_enabled_by_default: Boolean(profile.ai_enabled_by_default),
                onboarded: true,
            });
            setProfile(updated);
            setSavedProfile(true);
            setTimeout(() => setSavedProfile(false), 2000);
        } finally {
            setSavingProfile(false);
        }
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

    const labelStyle = {
        fontSize: 11,
        fontWeight: 700,
        display: "block",
        marginBottom: 5,
        color: "var(--text-muted)",
        textTransform: "uppercase",
    };

    return (
        <div
            className="joy-bottom-sheet-backdrop"
            style={{ alignItems: "center", zIndex: 1000 }}
            onClick={(e) => e.target === e.currentTarget && onClose()}
        >
            <div className="settings-modal" role="dialog" aria-label="Settings">
                {/* Clean Header */}
                <div className="settings-header">
                    <span style={{ fontSize: 18, fontWeight: 600, color: "var(--text-primary)" }}>Settings</span>
                    <button
                        onClick={onClose}
                        style={{
                            background: "var(--accent-light)",
                            border: "none",
                            borderRadius: "50%",
                            width: 34,
                            height: 34,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            color: "var(--text-primary)",
                        }}
                        aria-label="Close settings"
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* Floating Oat Tab Switcher */}
                <div className="settings-tabs">
                    {[
                        { key: "byok", icon: <Key size={14} />, label: "AI Keys" },
                        { key: "profile", icon: <Sliders size={14} />, label: "Profile" },
                        { key: "privacy", icon: <Shield size={14} />, label: "Privacy" },
                    ].map((t) => {
                        const active = tab === t.key;
                        return (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => setTab(t.key)}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 6,
                                    padding: "7px 14px",
                                    borderRadius: 999,
                                    border: "none",
                                    background: active ? "var(--accent)" : "transparent",
                                    color: active ? "#FFFFFF" : "var(--text-secondary)",
                                    fontSize: 13,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                }}
                            >
                                {t.icon} {t.label}
                            </button>
                        );
                    })}
                </div>

                {/* Scrollable Body */}
                <div className="settings-content">
                    {tab === "byok" && (
                        <div>
                            <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>Bring Your Own Key (BYOK)</h3>
                            <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 16, lineHeight: 1.45 }}>
                                Stored locally in your browser and sent only when you trigger an opt-in AI feature.
                            </p>

                            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                <div>
                                    <label style={labelStyle}>Server URL (for Mobile APK, e.g. http://192.168.1.10:8000)</label>
                                    <input
                                        type="url"
                                        className="joy-input"
                                        placeholder="http://10.0.2.2:8000"
                                        value={apiUrl}
                                        onChange={(e) => setApiUrl(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label style={labelStyle}>Groq API Key (Fast LLM & Voice)</label>
                                    <input
                                        type="password"
                                        className="joy-input"
                                        placeholder="gsk_..."
                                        value={apiKeys.groq || ""}
                                        onChange={(e) => setApiKeys((p) => ({ ...p, groq: e.target.value }))}
                                    />
                                </div>
                                <div>
                                    <label style={labelStyle}>Gemini API Key (LLM, Embeddings & OCR)</label>
                                    <input
                                        type="password"
                                        className="joy-input"
                                        placeholder="AIza..."
                                        value={apiKeys.gemini || ""}
                                        onChange={(e) => setApiKeys((p) => ({ ...p, gemini: e.target.value }))}
                                    />
                                </div>
                                <div>
                                    <label style={labelStyle}>OpenAI API Key (Optional)</label>
                                    <input
                                        type="password"
                                        className="joy-input"
                                        placeholder="sk-..."
                                        value={apiKeys.openai || ""}
                                        onChange={(e) => setApiKeys((p) => ({ ...p, openai: e.target.value }))}
                                    />
                                </div>
                                <div>
                                    <label style={labelStyle}>Jina AI Key (Optional Embeddings)</label>
                                    <input
                                        type="password"
                                        className="joy-input"
                                        placeholder="jina_..."
                                        value={apiKeys.jina || ""}
                                        onChange={(e) => setApiKeys((p) => ({ ...p, jina: e.target.value }))}
                                    />
                                </div>
                                <div>
                                    <label style={labelStyle}>Sarvam AI Key (Optional Indic)</label>
                                    <input
                                        type="password"
                                        className="joy-input"
                                        placeholder="sarvam key"
                                        value={apiKeys.sarvam || ""}
                                        onChange={(e) => setApiKeys((p) => ({ ...p, sarvam: e.target.value }))}
                                    />
                                </div>
                            </div>

                            <div style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 12 }}>
                                <button type="button" onClick={saveKeys} className="joy-btn joy-btn--primary">
                                    Save Keys Locally
                                </button>
                                {savedKeys && (
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, color: "#059669" }}>
                                        <Check size={15} /> Saved
                                    </span>
                                )}
                            </div>
                        </div>
                    )}

                    {tab === "profile" && (
                        <form onSubmit={handleSaveProfile} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                            <div>
                                <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>Journaling Profile</h3>
                                <p style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.45 }}>
                                    Customize prompt style, default depth, and topics to avoid.
                                </p>
                            </div>

                            {profile ? (
                                <>
                                    <div>
                                        <label style={labelStyle}>Preferred Prompt Tone</label>
                                        <select
                                            className="joy-select"
                                            value={profile.preferred_prompt_style || "reflective"}
                                            onChange={(e) =>
                                                setProfile((p) => ({ ...p, preferred_prompt_style: e.target.value }))
                                            }
                                        >
                                            <option value="gentle">Warm & Grounding</option>
                                            <option value="reflective">Thoughtful & Reflective</option>
                                            <option value="direct">Clear & Honest</option>
                                            <option value="storytelling">Creative & Narrative</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label style={labelStyle}>Default Question Depth</label>
                                        <select
                                            className="joy-select"
                                            value={profile.default_intensity || "reflective"}
                                            onChange={(e) =>
                                                setProfile((p) => ({ ...p, default_intensity: e.target.value }))
                                            }
                                        >
                                            <option value="gentle">Gentle (light & grounding)</option>
                                            <option value="reflective">Reflective (balanced)</option>
                                            <option value="deep">Deep (introspective)</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label style={labelStyle}>Topics to Avoid (comma-separated)</label>
                                        <input
                                            type="text"
                                            className="joy-input"
                                            placeholder="e.g. work deadlines, family conflict"
                                            value={avoidText}
                                            onChange={(e) => setAvoidText(e.target.value)}
                                        />
                                    </div>

                                    <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, cursor: "pointer" }}>
                                        <input
                                            type="checkbox"
                                            checked={Boolean(profile.ai_enabled_by_default)}
                                            onChange={(e) =>
                                                setProfile((p) => ({ ...p, ai_enabled_by_default: e.target.checked }))
                                            }
                                        />
                                        Enable optional AI features by default
                                    </label>

                                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 4 }}>
                                        <button type="submit" disabled={savingProfile} className="joy-btn joy-btn--primary">
                                            {savingProfile ? "Saving..." : "Save Profile"}
                                        </button>
                                        <button
                                            type="button"
                                            className="joy-btn joy-btn--soft"
                                            onClick={() => {
                                                onClose();
                                                navigate("/onboarding");
                                            }}
                                        >
                                            Edit Goals & Interests
                                        </button>
                                        {savedProfile && (
                                            <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, color: "#059669" }}>
                                                <Check size={15} /> Saved
                                            </span>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <div style={{ color: "var(--text-muted)", fontSize: 13 }}>Loading profile...</div>
                            )}
                        </form>
                    )}

                    {tab === "privacy" && (
                        <div>
                            <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>Privacy & Your Data</h3>
                            <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 18, lineHeight: 1.5 }}>
                                Signed in as <strong>{user?.email}</strong>. Entries are private by default and never sent to external telemetry.
                            </p>

                            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 16, marginBottom: 20 }}>
                                <div style={labelStyle}>Export Your Journal</div>
                                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
                                    <button
                                        type="button"
                                        disabled={exporting}
                                        onClick={() => handleExport("markdown")}
                                        className="joy-btn"
                                    >
                                        <Download size={15} /> Export Markdown
                                    </button>
                                    <button
                                        type="button"
                                        disabled={exporting}
                                        onClick={() => handleExport("json")}
                                        className="joy-btn joy-btn--primary"
                                    >
                                        <Download size={15} /> Export JSON
                                    </button>
                                </div>
                            </div>

                            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 16 }}>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        await logout();
                                        onClose();
                                    }}
                                    className="joy-btn joy-btn--danger"
                                >
                                    <LogOut size={15} /> Sign Out
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
