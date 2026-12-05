import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getProfile, saveProfile } from "../api";

const GOAL_SUGGESTIONS = [
    "Reduce stress & clear my mind",
    "Understand my emotions",
    "Build a daily reflection habit",
    "Track personal growth",
    "Preserve memories & photos",
    "Work through life decisions",
];

const INTEREST_SUGGESTIONS = [
    "Creativity",
    "Mindfulness",
    "Career & Purpose",
    "Relationships",
    "Health & Energy",
    "Gratitude",
];

export default function OnboardingPage({ onCompleted }) {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [lifeGoals, setLifeGoals] = useState([]);
    const [interests, setInterests] = useState([]);
    const [preferredStyle, setPreferredStyle] = useState("reflective");
    const [defaultIntensity, setDefaultIntensity] = useState("reflective");
    const [avoidText, setAvoidText] = useState("");
    const [aiEnabled, setAiEnabled] = useState(false);

    useEffect(() => {
        getProfile()
            .then((p) => {
                setLifeGoals(p.life_goals || []);
                setInterests(p.interests || []);
                setPreferredStyle(p.preferred_prompt_style || "reflective");
                setDefaultIntensity(p.default_intensity || "reflective");
                setAvoidText((p.topics_to_avoid || []).join(", "));
                setAiEnabled(Boolean(p.ai_enabled_by_default));
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    const toggleItem = (list, setter, item) => {
        setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        try {
            const topicsToAvoid = avoidText
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);

            const saved = await saveProfile({
                life_goals: lifeGoals,
                interests,
                preferred_prompt_style: preferredStyle,
                default_intensity: defaultIntensity,
                topics_to_avoid: topicsToAvoid,
                ai_enabled_by_default: aiEnabled,
                onboarded: true,
            });
            if (onCompleted) onCompleted(saved);
            navigate("/");
        } catch (err) {
            setError(err.response?.data?.detail || "Could not save your preferences.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <div style={{ padding: 40, color: "var(--text-muted)" }}>Loading your journaling profile...</div>;
    }

    const chipStyle = (selected) => ({
        padding: "8px 14px",
        borderRadius: 999,
        border: selected ? "1px solid var(--accent)" : "1px solid var(--border)",
        background: selected ? "var(--accent-light)" : "#fff",
        color: selected ? "var(--accent)" : "var(--text-secondary)",
        fontSize: 13,
        fontWeight: 500,
        cursor: "pointer",
    });

    return (
        <div style={{ maxWidth: 720, margin: "0 auto", paddingBottom: 48 }}>
            <div className="page-header" style={{ marginBottom: 20 }}>
                <div>
                    <h1 className="page-header-title">Personalize Your Journal</h1>
                    <p style={{ color: "var(--text-muted)", marginTop: 6, fontSize: 14 }}>
                        Tailor prompts, depth, and privacy settings to how you want to reflect. You can change this anytime.
                    </p>
                </div>
            </div>

            <form
                onSubmit={handleSubmit}
                style={{
                    background: "var(--card-bg)",
                    border: "1px solid var(--border)",
                    borderRadius: 16,
                    padding: 28,
                    display: "flex",
                    flexDirection: "column",
                    gap: 24,
                }}
            >
                <div>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: 10 }}>
                        1. What brings you to journaling right now?
                    </label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {GOAL_SUGGESTIONS.map((g) => (
                            <button
                                key={g}
                                type="button"
                                style={chipStyle(lifeGoals.includes(g))}
                                onClick={() => toggleItem(lifeGoals, setLifeGoals, g)}
                            >
                                {g}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: 10 }}>
                        2. Topics you enjoy exploring
                    </label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {INTEREST_SUGGESTIONS.map((item) => (
                            <button
                                key={item}
                                type="button"
                                style={chipStyle(interests.includes(item))}
                                onClick={() => toggleItem(interests, setInterests, item)}
                            >
                                {item}
                            </button>
                        ))}
                    </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
                    <div>
                        <label style={{ display: "block", fontWeight: 600, marginBottom: 8 }}>
                            3. Preferred prompt tone
                        </label>
                        <select
                            value={preferredStyle}
                            onChange={(e) => setPreferredStyle(e.target.value)}
                            style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "#fff" }}
                        >
                            <option value="gentle">Warm & Grounding</option>
                            <option value="reflective">Thoughtful & Reflective</option>
                            <option value="direct">Clear & Honest</option>
                            <option value="storytelling">Creative & Narrative</option>
                        </select>
                    </div>

                    <div>
                        <label style={{ display: "block", fontWeight: 600, marginBottom: 8 }}>
                            4. Default question depth
                        </label>
                        <select
                            value={defaultIntensity}
                            onChange={(e) => setDefaultIntensity(e.target.value)}
                            style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "#fff" }}
                        >
                            <option value="gentle">Gentle (light & grounding)</option>
                            <option value="reflective">Reflective (balanced)</option>
                            <option value="deep">Deep (challenging & introspective)</option>
                        </select>
                    </div>
                </div>

                <div>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>
                        5. Topics to avoid (comma-separated, optional)
                    </label>
                    <input
                        type="text"
                        placeholder="e.g., family conflict, weight, work deadlines"
                        value={avoidText}
                        onChange={(e) => setAvoidText(e.target.value)}
                        style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "#fafafa" }}
                    />
                </div>

                <div
                    style={{
                        padding: 16,
                        borderRadius: 12,
                        background: "var(--hover-fill)",
                        border: "1px solid var(--border)",
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 12,
                    }}
                >
                    <input
                        id="ai-consent-toggle"
                        type="checkbox"
                        checked={aiEnabled}
                        onChange={(e) => setAiEnabled(e.target.checked)}
                        style={{ marginTop: 4 }}
                    />
                    <label htmlFor="ai-consent-toggle" style={{ cursor: "pointer", fontSize: 13, lineHeight: 1.5 }}>
                        <strong>Enable optional AI prompt personalization by default</strong>
                        <div style={{ color: "var(--text-muted)", marginTop: 2 }}>
                            When off (recommended for maximum privacy), JoY uses its curated local prompt library and never sends your preferences or entries to an LLM unless you click an AI feature.
                        </div>
                    </label>
                </div>

                {error && <div style={{ color: "#DC2626", fontSize: 13 }}>{error}</div>}

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
                    <button
                        type="submit"
                        disabled={saving}
                        style={{
                            padding: "12px 24px",
                            borderRadius: 10,
                            border: "none",
                            background: "var(--accent)",
                            color: "#fff",
                            fontWeight: 600,
                            cursor: "pointer",
                        }}
                    >
                        {saving ? "Saving..." : "Save & Start Writing"}
                    </button>
                </div>
            </form>
        </div>
    );
}
