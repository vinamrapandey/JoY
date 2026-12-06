import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createEntry, deleteMedia, getProfile, recommendPrompt, transcribeVoice, uploadMedia } from "../api";
import AuthenticatedImage from "../components/AuthenticatedImage";
import RichTextEditor from "../components/RichTextEditor";
import { Calendar, Image as ImageIcon, Mic, RefreshCw, Smile, Sparkles, Trash2, X } from "lucide-react";

const MOODS = [
    { value: "calm", label: "Calm", emoji: "😌" },
    { value: "grateful", label: "Grateful", emoji: "🙏" },
    { value: "hopeful", label: "Hopeful", emoji: "🌱" },
    { value: "energized", label: "Energized", emoji: "⚡" },
    { value: "tired", label: "Tired", emoji: "😴" },
    { value: "anxious", label: "Anxious", emoji: "😰" },
    { value: "overwhelmed", label: "Overwhelmed", emoji: "😵" },
    { value: "sad", label: "Sad", emoji: "😔" },
];

const TIME_OPTIONS = [2, 5, 15];
const INTENSITIES = [
    { value: "gentle", label: "Gentle" },
    { value: "reflective", label: "Reflective" },
    { value: "deep", label: "Deep" },
];

function formatReadableDate(iso) {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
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

    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [attachments, setAttachments] = useState([]);
    const [uploading, setUploading] = useState(false);
    const [transcribing, setTranscribing] = useState(false);
    const [sourceType, setSourceType] = useState("typed");
    const [allowAi, setAllowAi] = useState(false);
    const [aiDefaultEnabled, setAiDefaultEnabled] = useState(false);

    const [saving, setSaving] = useState(false);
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
                // Keep UI usable even if prompt fetch fails
            } finally {
                setLoadingPrompt(false);
            }
        },
        [mood, questionIntensity, availableMinutes]
    );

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
            setError(err.response?.data?.detail || "Voice transcription failed (add Groq key in Settings -> AI Keys).");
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
            navigate(`/entry/${created.id}`);
        } catch (err) {
            setError(err.response?.data?.detail || "Failed to save entry.");
        } finally {
            setSaving(false);
        }
    };

    const activeMood = MOODS.find((m) => m.value === mood) || MOODS[0];

    return (
        <div className="joy-page" style={{ maxWidth: 740 }}>
            <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {/* Compact Pixel-Journal-Style Top Action Bar */}
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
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
                            className="joy-btn joy-btn--sm"
                            style={{ minHeight: 38, padding: "6px 10px" }}
                            title="Attach Photo"
                            aria-label="Attach Photo"
                        >
                            <ImageIcon size={17} />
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
                            className="joy-btn joy-btn--sm"
                            style={{ minHeight: 38, padding: "6px 10px" }}
                            title="Voice Audio"
                            aria-label="Voice Audio"
                        >
                            <Mic size={17} />
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowCheckin((v) => !v)}
                            className={`joy-pill ${showCheckin ? "is-active" : ""}`}
                            style={{ minHeight: 38, padding: "5px 12px" }}
                        >
                            <span>{activeMood.emoji}</span>
                            <span>{activeMood.label}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setAllowAi((v) => !v)}
                            className={`joy-pill ${allowAi ? "is-active" : ""}`}
                            style={{ minHeight: 38, padding: "5px 10px" }}
                            title="Allow optional AI reflection & search on this entry"
                        >
                            <Sparkles size={14} />
                            <span style={{ fontSize: 12 }}>AI {allowAi ? "On" : "Off"}</span>
                        </button>
                    </div>

                    <button
                        type="submit"
                        disabled={saving}
                        className="joy-btn joy-btn--primary"
                        style={{ minHeight: 38, padding: "7px 18px", borderRadius: 999 }}
                    >
                        {saving ? "Saving..." : "Save"}
                    </button>
                </div>

                {/* Collapsible Mood & Depth Check-in Panel */}
                {showCheckin && (
                    <div className="joy-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                                Mood & Prompt Check-in
                            </span>
                            <button
                                type="button"
                                onClick={() => setShowCheckin(false)}
                                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="joy-pill-row joy-pill-scroll">
                            {MOODS.map((m) => (
                                <button
                                    key={m.value}
                                    type="button"
                                    className={`joy-pill ${mood === m.value ? "is-active" : ""}`}
                                    onClick={() => setMood(m.value)}
                                >
                                    <span>{m.emoji}</span> {m.label}
                                </button>
                            ))}
                        </div>

                        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                            {TIME_OPTIONS.map((mins) => (
                                <button
                                    key={mins}
                                    type="button"
                                    className={`joy-pill ${availableMinutes === mins ? "is-active" : ""}`}
                                    onClick={() => setAvailableMinutes(mins)}
                                >
                                    {mins === 15 ? "15m+" : `${mins}m`}
                                </button>
                            ))}
                            {INTENSITIES.map((item) => (
                                <button
                                    key={item.value}
                                    type="button"
                                    className={`joy-pill ${questionIntensity === item.value ? "is-active" : ""}`}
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
                                style={{ flex: 1 }}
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

                {/* Clean Paper Writing Surface */}
                <div className="joy-card" style={{ padding: "20px 18px" }}>
                    {attachments.length > 0 && (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 10, marginBottom: 16 }}>
                            {attachments.map((att) => (
                                <div
                                    key={att.id}
                                    style={{
                                        position: "relative",
                                        borderRadius: 12,
                                        overflow: "hidden",
                                        border: "1px solid var(--border)",
                                    }}
                                >
                                    <AuthenticatedImage
                                        mediaId={att.id}
                                        alt={att.original_filename}
                                        style={{ width: "100%", height: 110, objectFit: "cover", display: "block" }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveAttachment(att.id)}
                                        title="Remove image"
                                        style={{
                                            position: "absolute",
                                            top: 6,
                                            right: 6,
                                            background: "rgba(0,0,0,0.65)",
                                            color: "#fff",
                                            border: "none",
                                            borderRadius: 8,
                                            padding: 5,
                                            cursor: "pointer",
                                        }}
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    <input
                        type="text"
                        placeholder="Add title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        style={{
                            width: "100%",
                            border: "none",
                            outline: "none",
                            background: "transparent",
                            fontSize: 24,
                            fontWeight: 700,
                            color: "var(--text-primary)",
                            marginBottom: 8,
                        }}
                    />

                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, color: "var(--text-muted)", fontSize: 13 }}>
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
                                color: "var(--text-muted)",
                                fontSize: 13,
                                cursor: "pointer",
                            }}
                        >
                            <Calendar size={14} />
                            <span>{formatReadableDate(entryDate)}</span>
                        </button>
                        <input
                            ref={dateInputRef}
                            type="date"
                            value={entryDate}
                            max={todayStr}
                            onChange={(e) => setEntryDate(e.target.value)}
                            style={{ position: "absolute", opacity: 0, pointerEvents: "none", width: 1, height: 1 }}
                        />
                        {transcribing && <span style={{ color: "var(--accent)" }}>• Transcribing voice...</span>}
                        {uploading && <span style={{ color: "var(--accent)" }}>• Uploading photo...</span>}
                    </div>

                    <RichTextEditor
                        content={content}
                        onChange={setContent}
                        placeholder="What's on your mind?"
                        minimal
                    />
                </div>

                {error && <div style={{ color: "#DC2626", fontSize: 13 }}>{error}</div>}

                {/* Subtle Bottom Prompt Card (Pixel Journal style) */}
                {showPrompt ? (
                    <div
                        style={{
                            background: "var(--accent-light)",
                            border: "1px solid var(--border)",
                            borderRadius: 16,
                            padding: "14px 16px",
                        }}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase" }}>
                                <Sparkles size={13} /> {questionIntensity} • {availableMinutes === 15 ? "15m+" : `${availableMinutes}m`}
                            </span>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <button
                                    type="button"
                                    disabled={loadingPrompt}
                                    onClick={() => fetchPrompt(seenPromptIds, false)}
                                    style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "#fff", border: "1px solid var(--border)", borderRadius: 8, padding: "4px 9px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                                >
                                    <RefreshCw size={12} /> Swap
                                </button>
                                {aiDefaultEnabled && (
                                    <button
                                        type="button"
                                        disabled={loadingPrompt}
                                        onClick={() => fetchPrompt(seenPromptIds, true)}
                                        style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "#fff", border: "1px solid var(--accent)", color: "var(--accent)", borderRadius: 8, padding: "4px 9px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                                    >
                                        <Sparkles size={12} /> AI
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setShowPrompt(false)}
                                    style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: 2 }}
                                    title="Hide prompt"
                                >
                                    <X size={15} />
                                </button>
                            </div>
                        </div>
                        <p style={{ fontSize: 15, fontWeight: 500, color: "var(--text-primary)", lineHeight: 1.45, margin: 0 }}>
                            {loadingPrompt ? "Choosing a gentle prompt..." : prompt?.text || "What is on your mind today?"}
                        </p>
                    </div>
                ) : (
                    <div>
                        <button
                            type="button"
                            onClick={() => setShowPrompt(true)}
                            className="joy-pill"
                        >
                            <Sparkles size={14} /> Show a writing prompt
                        </button>
                    </div>
                )}
            </form>
        </div>
    );
}
