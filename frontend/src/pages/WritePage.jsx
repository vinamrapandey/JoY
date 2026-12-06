import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createEntry, deleteMedia, getProfile, recommendPrompt, transcribeVoice, uploadMedia } from "../api";
import { getMoodMeta, joyTokens } from "../design/tokens";
import AuthenticatedImage from "../components/AuthenticatedImage";
import RichTextEditor from "../components/RichTextEditor";
import MoodSelector from "../components/ui/MoodSelector";
import PromptCard from "../components/ui/PromptCard";
import { Calendar, Check, ChevronDown, Image as ImageIcon, Mic, Sparkles, Trash2 } from "lucide-react";

function formatReadableDate(iso) {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
    });
}

export default function WritePage() {
    const navigate = useNavigate();
    const todayStr = new Date().toISOString().slice(0, 10);

    const [entryDate, setEntryDate] = useState(todayStr);
    const [mood, setMood] = useState("calm");
    const [moodIntensity, setMoodIntensity] = useState(3);
    const [moodNote, setMoodNote] = useState("");
    const [availableMinutes, setAvailableMinutes] = useState(5);
    const [questionIntensity, setQuestionIntensity] = useState("reflective");
    const [showCheckin, setShowCheckin] = useState(false);
    const [showPrompt, setShowPrompt] = useState(true);

    const [prompt, setPrompt] = useState(null);
    const [seenPromptIds, setSeenPromptIds] = useState([]);
    const [loadingPrompt, setLoadingPrompt] = useState(false);

    const [title, setTitle] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("joy_draft_v1") || "{}").title || "";
        } catch {
            return "";
        }
    });
    const [content, setContent] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("joy_draft_v1") || "{}").content || "";
        } catch {
            return "";
        }
    });
    const [attachments, setAttachments] = useState([]);
    const [uploading, setUploading] = useState(false);
    const [transcribing, setTranscribing] = useState(false);
    const [sourceType, setSourceType] = useState("typed");
    const [allowAi, setAllowAi] = useState(false);
    const [aiDefaultEnabled, setAiDefaultEnabled] = useState(false);

    const [saving, setSaving] = useState(false);
    const [savedFeedback, setSavedFeedback] = useState(false);
    const [error, setError] = useState("");

    const startTimeRef = useRef(Date.now());
    const photoInputRef = useRef(null);
    const audioInputRef = useRef(null);
    const dateInputRef = useRef(null);

    useEffect(() => {
        getProfile()
            .then((p) => {
                if (p.default_intensity) setQuestionIntensity(p.default_intensity);
                setAllowAi(Boolean(p.ai_enabled_by_default));
                setAiDefaultEnabled(Boolean(p.ai_enabled_by_default));
            })
            .catch(() => {});
    }, []);

    const fetchPrompt = useCallback(
        async (excludeIds = [], useAi = false) => {
            setLoadingPrompt(true);
            try {
                const res = await recommendPrompt({
                    mood,
                    intensity: questionIntensity,
                    available_minutes: availableMinutes,
                    exclude_prompt_ids: excludeIds,
                    use_ai: useAi,
                });
                setPrompt(res);
                if (res.id) {
                    setSeenPromptIds((prev) => (prev.includes(res.id) ? prev : [...prev, res.id]));
                }
            } catch {
                // Non-fatal fallback
            } finally {
                setLoadingPrompt(false);
            }
        },
        [mood, questionIntensity, availableMinutes]
    );

    useEffect(() => {
        try {
            if (title || content) {
                localStorage.setItem("joy_draft_v1", JSON.stringify({ title, content }));
            } else {
                localStorage.removeItem("joy_draft_v1");
            }
        } catch {
            // Ignore storage quota errors
        }
    }, [title, content]);

    useEffect(() => {
        if (showPrompt) {
            fetchPrompt([], false);
        }
    }, [showPrompt, fetchPrompt]);

    const handleUploadImage = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        setUploading(true);
        setError("");
        try {
            const media = await uploadMedia(file);
            setAttachments((prev) => [...prev, media]);
        } catch (err) {
            setError(err.response?.data?.detail || "Image upload failed.");
        } finally {
            setUploading(false);
        }
    };

    const handleRemoveAttachment = async (mediaId) => {
        try {
            await deleteMedia(mediaId);
        } catch {
            // Best-effort cleanup
        }
        setAttachments((prev) => prev.filter((a) => a.id !== mediaId));
    };

    const handleVoiceUpload = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        setTranscribing(true);
        setError("");
        try {
            const res = await transcribeVoice(file);
            if (res.transcript) {
                setContent((prev) => `${prev || ""}<p>${res.transcript}</p>`);
                setSourceType("voice");
            }
        } catch (err) {
            setError(err.response?.data?.detail || "Voice transcription requires a Groq key in Settings → AI Keys.");
        } finally {
            setTranscribing(false);
        }
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!content || !content.replace(/<[^>]+>/g, "").trim()) {
            setError("Write a few words before saving.");
            return;
        }
        setSaving(true);
        setError("");
        try {
            const elapsedSec = Math.max(0, Math.round((Date.now() - startTimeRef.current) / 1000));
            const created = await createEntry({
                entry_date: entryDate,
                title,
                content,
                mood,
                mood_intensity: moodIntensity,
                mood_note: moodNote || null,
                prompt_id: showPrompt && prompt?.id ? prompt.id : null,
                prompt_text_snapshot: showPrompt && prompt?.text ? prompt.text : null,
                question_intensity: questionIntensity,
                available_minutes: availableMinutes,
                writing_duration_sec: elapsedSec,
                source_type: sourceType,
                allow_ai_processing: allowAi,
                media_ids: attachments.map((a) => a.id),
            });
            localStorage.removeItem("joy_draft_v1");
            setSavedFeedback(true);
            setTimeout(() => navigate(`/entry/${created.id}`), 350);
        } catch (err) {
            setError(err.response?.data?.detail || "Failed to save entry.");
        } finally {
            setSaving(false);
        }
    };

    const activeMood = getMoodMeta(mood) || joyTokens.moods[0];

    return (
        <div className="joy-page" style={{ maxWidth: 680 }}>
            <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {/* Hygge Pure White Paper Sheet */}
                <div
                    className="joy-card"
                    style={{
                        padding: "26px 22px 24px",
                        borderRadius: 28,
                        boxShadow: "var(--shadow-md)",
                    }}
                >
                    {/* Top Row: Date + Subtle Circular Check-in Trigger (Hygge style) */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                        <button
                            type="button"
                            onClick={() => dateInputRef.current?.showPicker?.() || dateInputRef.current?.click()}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                background: "none",
                                border: "none",
                                padding: 0,
                                fontSize: 13,
                                color: "var(--text-muted)",
                                cursor: "pointer",
                            }}
                        >
                            <Calendar size={14} />
                            <span>{formatReadableDate(entryDate)}</span>
                            <span>· {activeMood.emoji} {activeMood.label}</span>
                        </button>
                        <input
                            ref={dateInputRef}
                            type="date"
                            value={entryDate}
                            max={todayStr}
                            onChange={(e) => setEntryDate(e.target.value)}
                            style={{ position: "absolute", opacity: 0, pointerEvents: "none", width: 1, height: 1 }}
                        />

                        <button
                            type="button"
                            onClick={() => setShowCheckin((v) => !v)}
                            title="Mood, time & depth check-in"
                            aria-label="Toggle mood check-in"
                            style={{
                                width: 34,
                                height: 34,
                                borderRadius: "50%",
                                border: "none",
                                background: "var(--accent-light)",
                                color: "var(--text-primary)",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                            }}
                        >
                            <ChevronDown
                                size={17}
                                style={{
                                    transform: showCheckin ? "rotate(180deg)" : "rotate(0deg)",
                                    transition: "transform 0.15s ease",
                                }}
                            />
                        </button>
                    </div>

                    {/* Collapsible Check-in Drawer */}
                    {showCheckin && (
                        <div className="joy-surface-muted" style={{ marginBottom: 18, display: "flex", flexDirection: "column", gap: 12 }}>
                            <MoodSelector value={mood} onChange={setMood} scrollable={false} />
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                                {joyTokens.timeOptions.map((t) => (
                                    <button
                                        key={t.mins}
                                        type="button"
                                        className={`joy-pill ${availableMinutes === t.mins ? "is-active" : ""}`}
                                        style={{ minHeight: 34, padding: "4px 11px", fontSize: 12 }}
                                        onClick={() => setAvailableMinutes(t.mins)}
                                    >
                                        {t.label}
                                    </button>
                                ))}
                                {joyTokens.intensities.map((item) => (
                                    <button
                                        key={item.value}
                                        type="button"
                                        className={`joy-pill ${questionIntensity === item.value ? "is-active" : ""}`}
                                        style={{ minHeight: 34, padding: "4px 11px", fontSize: 12 }}
                                        onClick={() => setQuestionIntensity(item.value)}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <span style={{ fontSize: 12, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                                    Intensity {moodIntensity}/5
                                </span>
                                <input
                                    type="range"
                                    min={1}
                                    max={5}
                                    value={moodIntensity}
                                    onChange={(e) => setMoodIntensity(Number(e.target.value))}
                                    style={{ flex: 1, accentColor: "var(--accent)" }}
                                />
                            </div>
                            <input
                                type="text"
                                className="joy-input"
                                placeholder="Optional mood note..."
                                value={moodNote}
                                onChange={(e) => setMoodNote(e.target.value)}
                            />
                        </div>
                    )}

                    {/* Attached Photos */}
                    {attachments.length > 0 && (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(115px, 1fr))", gap: 10, marginBottom: 16 }}>
                            {attachments.map((att) => (
                                <div key={att.id} style={{ position: "relative", borderRadius: 14, overflow: "hidden", border: "1px solid var(--border)" }}>
                                    <AuthenticatedImage
                                        mediaId={att.id}
                                        alt={att.original_filename}
                                        style={{ width: "100%", height: 108, objectFit: "cover", display: "block" }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveAttachment(att.id)}
                                        style={{ position: "absolute", top: 6, right: 6, background: "rgba(31,26,23,0.7)", color: "#fff", border: "none", borderRadius: 8, padding: 5, cursor: "pointer" }}
                                        title="Remove image"
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Large Hygge Title */}
                    <input
                        type="text"
                        placeholder="Give today a title..."
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        style={{
                            width: "100%",
                            border: "none",
                            outline: "none",
                            background: "transparent",
                            fontSize: "1.95rem",
                            fontWeight: 500,
                            lineHeight: 1.2,
                            letterSpacing: "-0.02em",
                            color: "var(--text-primary)",
                            marginBottom: 14,
                        }}
                    />

                    {/* Clean Writing Body */}
                    <RichTextEditor
                        content={content}
                        onChange={setContent}
                        placeholder="Keep your story unfolding. Just tap to continue!"
                        minimal
                    />

                    {(uploading || transcribing) && (
                        <div style={{ fontSize: 12, color: "var(--accent)", marginTop: 8 }}>
                            {uploading ? "Attaching photo..." : "Transcribing voice note..."}
                        </div>
                    )}
                </div>

                {/* Unobtrusive Prompt Card */}
                {showPrompt && (
                    <PromptCard
                        prompt={prompt}
                        loading={loadingPrompt}
                        intensity={questionIntensity}
                        availableMinutes={availableMinutes}
                        aiEnabled={aiDefaultEnabled}
                        onSwap={() => fetchPrompt(seenPromptIds, false)}
                        onAiTailor={() => fetchPrompt(seenPromptIds, true)}
                        onChangePrefs={() => setShowCheckin(true)}
                        onDismiss={() => setShowPrompt(false)}
                    />
                )}

                {error && <div style={{ color: "#DC2626", fontSize: 13, textAlign: "center" }}>{error}</div>}

                {/* Centered Hygge Floating Oat Pill Dock */}
                <div style={{ display: "flex", justifyContent: "center", paddingTop: 4 }}>
                    <div className="hygge-floating-dock">
                        <button
                            type="submit"
                            disabled={saving}
                            className="hygge-dock-primary"
                            title="Save Entry"
                            aria-label="Save Entry"
                        >
                            {savedFeedback ? <Check size={18} /> : <Check size={18} />}
                        </button>

                        <input
                            ref={photoInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleUploadImage}
                            style={{ display: "none" }}
                        />
                        <button
                            type="button"
                            disabled={uploading}
                            onClick={() => photoInputRef.current?.click()}
                            className="hygge-dock-btn"
                            title="Attach Photo"
                            aria-label="Attach Photo"
                        >
                            <ImageIcon size={18} />
                        </button>

                        <button
                            type="button"
                            onClick={() => setAllowAi((v) => !v)}
                            className="hygge-dock-btn"
                            style={{
                                background: allowAi ? "var(--accent-light)" : "transparent",
                                color: allowAi ? "var(--accent-hover)" : "var(--text-primary)",
                            }}
                            title={`AI Reflection ${allowAi ? "On" : "Off"}`}
                            aria-label="Toggle AI consent"
                        >
                            <Sparkles size={18} />
                        </button>

                        <input
                            ref={audioInputRef}
                            type="file"
                            accept="audio/*"
                            onChange={handleVoiceUpload}
                            style={{ display: "none" }}
                        />
                        <button
                            type="button"
                            disabled={transcribing}
                            onClick={() => audioInputRef.current?.click()}
                            className="hygge-dock-btn"
                            title="Voice Note"
                            aria-label="Voice Note"
                        >
                            <Mic size={18} />
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
}
