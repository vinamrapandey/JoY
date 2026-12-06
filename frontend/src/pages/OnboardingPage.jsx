import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getProfile, saveProfile } from "../api";
import { joyTokens } from "../design/tokens";
import { HyggeCozyIllustration } from "../components/ui/HyggeIllustration";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from "lucide-react";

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
    "Slow Living",
    "Self-Compassion",
];

const STYLE_OPTIONS = [
    { value: "gentle", title: "Warm & Grounding", desc: "Soft, reassuring questions that meet you where you are." },
    { value: "reflective", title: "Thoughtful & Reflective", desc: "Balanced prompts to notice patterns and perspectives." },
    { value: "direct", title: "Clear & Honest", desc: "Focused questions that cut through mental clutter." },
    { value: "storytelling", title: "Creative & Narrative", desc: "Memory-rich prompts that capture details and scenes." },
];

export default function OnboardingPage({ onCompleted }) {
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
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
        return (
            <div className="joy-page">
                <LoadingSkeleton rows={3} />
            </div>
        );
    }

    const TOTAL_STEPS = 4;

    return (
        <div className="joy-page" style={{ maxWidth: 640 }}>
            {/* Hygge-Style Hero Header */}
            <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: "2.35rem", fontWeight: 500, letterSpacing: "-0.03em", color: "var(--text-primary)", lineHeight: 1.1 }}>
                    JoY
                </div>
            </div>

            <div className="hygge-layered-wrap">
                <form onSubmit={handleSubmit} className="joy-card" style={{ borderRadius: 28, padding: 22, display: "flex", flexDirection: "column", gap: 20 }}>
                    {/* Cozy Hero Strip + Progress Bar (inspired by Hygge left screen) */}
                    <div
                        style={{
                            background: "var(--oat-pill)",
                            borderRadius: 20,
                            padding: "16px 18px 14px",
                            border: "1px solid var(--border-subtle)",
                        }}
                    >
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, marginBottom: 12 }}>
                            <p style={{ fontSize: 15, fontWeight: 500, color: "var(--text-primary)", lineHeight: 1.4 }}>
                                Let your thoughts cozy up on the pages of your journal.
                            </p>
                            <HyggeCozyIllustration width={84} height={58} />
                        </div>

                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 600, color: "var(--text-muted)", marginBottom: 6 }}>
                            <span>Introduction</span>
                            <span>{step} of {TOTAL_STEPS}</span>
                        </div>
                        <div style={{ display: "flex", gap: 5 }}>
                            {[1, 2, 3, 4].map((num) => (
                                <button
                                    key={num}
                                    type="button"
                                    onClick={() => setStep(num)}
                                    aria-label={`Go to step ${num}`}
                                    style={{
                                        flex: 1,
                                        height: 5,
                                        borderRadius: 999,
                                        border: "none",
                                        cursor: "pointer",
                                        background: num <= step ? "var(--accent)" : "var(--border)",
                                        transition: "background 0.2s ease",
                                    }}
                                />
                            ))}
                        </div>
                    </div>
                {step === 1 && (
                    <div>
                        <h2 className="joy-serif" style={{ fontSize: "1.4rem", fontWeight: 500, marginBottom: 6 }}>
                            What brings you to journaling right now?
                        </h2>
                        <p style={{ fontSize: 14, color: "var(--text-muted)", marginBottom: 16 }}>
                            Choose as many as feel true—or skip straight ahead.
                        </p>
                        <div className="joy-pill-row">
                            {GOAL_SUGGESTIONS.map((g) => (
                                <button
                                    key={g}
                                    type="button"
                                    className={`joy-pill ${lifeGoals.includes(g) ? "is-active" : ""}`}
                                    onClick={() => toggleItem(lifeGoals, setLifeGoals, g)}
                                >
                                    {lifeGoals.includes(g) && <Check size={14} />} {g}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {step === 2 && (
                    <div>
                        <h2 className="joy-serif" style={{ fontSize: "1.4rem", fontWeight: 500, marginBottom: 6 }}>
                            Which parts of life feel closest right now?
                        </h2>
                        <p style={{ fontSize: 14, color: "var(--text-muted)", marginBottom: 16 }}>
                            These gently inform optional prompts when you ask for inspiration.
                        </p>
                        <div className="joy-pill-row">
                            {INTEREST_SUGGESTIONS.map((item) => (
                                <button
                                    key={item}
                                    type="button"
                                    className={`joy-pill ${interests.includes(item) ? "is-active" : ""}`}
                                    onClick={() => toggleItem(interests, setInterests, item)}
                                >
                                    {interests.includes(item) && <Check size={14} />} {item}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {step === 3 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                        <div>
                            <h2 className="joy-serif" style={{ fontSize: "1.4rem", fontWeight: 500, marginBottom: 6 }}>
                                Choose your prompt voice & depth
                            </h2>
                            <p style={{ fontSize: 14, color: "var(--text-muted)", marginBottom: 14 }}>
                                Every session lets you switch depth anytime—even to free-write without a prompt.
                            </p>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
                                {STYLE_OPTIONS.map((opt) => {
                                    const active = preferredStyle === opt.value;
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => setPreferredStyle(opt.value)}
                                            style={{
                                                textAlign: "left",
                                                padding: 14,
                                                borderRadius: 14,
                                                border: active ? "1.5px solid var(--accent)" : "1px solid var(--border)",
                                                background: active ? "var(--accent-light)" : "var(--bg-secondary)",
                                                cursor: "pointer",
                                            }}
                                        >
                                            <div style={{ fontWeight: 600, fontSize: 14, color: active ? "var(--accent)" : "var(--text-primary)", marginBottom: 4 }}>
                                                {opt.title}
                                            </div>
                                            <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45 }}>
                                                {opt.desc}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div>
                            <label className="joy-label">Default Emotional Depth</label>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
                                {joyTokens.intensities.map((item) => {
                                    const active = defaultIntensity === item.value;
                                    return (
                                        <button
                                            key={item.value}
                                            type="button"
                                            onClick={() => setDefaultIntensity(item.value)}
                                            style={{
                                                textAlign: "left",
                                                padding: 12,
                                                borderRadius: 12,
                                                border: active ? "1.5px solid var(--accent)" : "1px solid var(--border)",
                                                background: active ? "var(--accent-light)" : "#ffffff",
                                                cursor: "pointer",
                                            }}
                                        >
                                            <div style={{ fontWeight: 600, fontSize: 13, color: active ? "var(--accent)" : "var(--text-primary)" }}>
                                                {item.label}
                                            </div>
                                            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                                                {item.description}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {step === 4 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                        <div>
                            <h2 className="joy-serif" style={{ fontSize: "1.4rem", fontWeight: 500, marginBottom: 6 }}>
                                Boundaries & Privacy
                            </h2>
                            <p style={{ fontSize: 14, color: "var(--text-muted)" }}>
                                Your journal stays private by default. Set any topics you never want prompts to mention.
                            </p>
                        </div>

                        <div>
                            <label className="joy-label">Topics to avoid (comma-separated, optional)</label>
                            <input
                                type="text"
                                className="joy-input"
                                placeholder="e.g., family conflict, work deadlines, weight"
                                value={avoidText}
                                onChange={(e) => setAvoidText(e.target.value)}
                            />
                        </div>

                        <label
                            htmlFor="ai-consent-toggle"
                            style={{
                                padding: 16,
                                borderRadius: 14,
                                background: "var(--bg)",
                                border: "1px solid var(--border)",
                                display: "flex",
                                alignItems: "flex-start",
                                gap: 12,
                                cursor: "pointer",
                            }}
                        >
                            <input
                                id="ai-consent-toggle"
                                type="checkbox"
                                checked={aiEnabled}
                                onChange={(e) => setAiEnabled(e.target.checked)}
                                style={{ marginTop: 4, width: 18, height: 18, accentColor: "var(--accent)" }}
                            />
                            <div style={{ fontSize: 13, lineHeight: 1.5 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                                    <ShieldCheck size={15} color="var(--accent)" />
                                    Enable optional AI reflections by default
                                </div>
                                <div style={{ color: "var(--text-muted)", marginTop: 3 }}>
                                    When unchecked (recommended for strict privacy), curated local prompts are used and entries are never sent to an AI unless you explicitly opt in on a page.
                                </div>
                            </div>
                        </label>
                    </div>
                )}

                {error && <div style={{ color: "#DC2626", fontSize: 13 }}>{error}</div>}

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 6 }}>
                    {step > 1 ? (
                        <button type="button" className="joy-btn" onClick={() => setStep((s) => s - 1)}>
                            <ArrowLeft size={15} /> Back
                        </button>
                    ) : (
                        <span />
                    )}

                    {step < TOTAL_STEPS ? (
                        <button type="button" className="joy-btn joy-btn--hygge" onClick={() => setStep((s) => s + 1)}>
                            Continue <ArrowRight size={15} />
                        </button>
                    ) : (
                        <button type="submit" disabled={saving} className="joy-btn joy-btn--hygge">
                            {saving ? "Saving..." : "Start Journaling"}
                        </button>
                    )}
                </div>
            </form>
            </div>
        </div>
    );
}
