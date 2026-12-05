import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createEntry, deleteMedia, getProfile, recommendPrompt, transcribeVoice, uploadMedia } from "../api";
import AuthenticatedImage from "../components/AuthenticatedImage";
import RichTextEditor from "../components/RichTextEditor";
import { Mic, RefreshCw, Sparkles, Trash2 } from "lucide-react";

const MOODS = [
    { value: "calm", label: "Calm" },
    { value: "grateful", label: "Grateful" },
    { value: "hopeful", label: "Hopeful" },
    { value: "energized", label: "Energized" },
    { value: "tired", label: "Tired" },
    { value: "anxious", label: "Anxious" },
    { value: "overwhelmed", label: "Overwhelmed" },
    { value: "sad", label: "Sad" },
];

const TIME_OPTIONS = [2, 5, 15];
const INTENSITIES = [
    { value: "gentle", label: "Gentle" },
    { value: "reflective", label: "Reflective" },
    { value: "deep", label: "Deep" },
];

export default function WritePage() {
    const navigate = useNavigate();
    const todayStr = new Date().toISOString().slice(0, 10);

    const [entryDate, setEntryDate] = useState(todayStr);
    const [mood, setMood] = useState("calm");
    const [moodIntensity, setMoodIntensity] = useState(3);
    const [moodNote, setMoodNote] = useState("");
    const [availableMinutes, setAvailableMinutes] = useState(5);
    const [questionIntensity, setQuestionIntensity] = useState("reflective");
    const [freeWriteMode, setFreeWriteMode] = useState(false);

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
    const [savedBanner, setSavedBanner] = useState("");

    const startTimeRef = useRef(Date.now());
    const audioInputRef = useRef(null);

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
        if (!freeWriteMode) {
            fetchPrompt([], false);
        }
    }, [freeWriteMode, fetchPrompt]);

    const handleUploadImage = async (file) => {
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
            setError(err.response?.data?.detail || "Voice transcription failed (requires Groq API key in Settings -> AI Keys).");
        } finally {
            setTranscribing(false);
        }
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!content || !content.replace(/<[^>]+>/g, "").trim()) {
            setError("Write a few words before saving your entry.");
            return;
        }
        setSaving(true);
        setError("");
        setSavedBanner("");
        try {
            const elapsedSec = Math.max(0, Math.round((Date.now() - startTimeRef.current) / 1000));
            const created = await createEntry({
                entry_date: entryDate,
                title,
                content,
                mood,
                mood_intensity: moodIntensity,
                mood_note: moodNote || null,
                prompt_id: !freeWriteMode && prompt?.id ? prompt.id : null,
                prompt_text_snapshot: !freeWriteMode && prompt?.text ? prompt.text : null,
                question_intensity: questionIntensity,
                available_minutes: availableMinutes,
                writing_duration_sec: elapsedSec,
                source_type: sourceType,
                allow_ai_processing: allowAi,
                media_ids: attachments.map((a) => a.id),
            });
            setSavedBanner("Entry saved privately.");
            navigate(`/entry/${created.id}`);
        } catch (err) {
            setError(err.response?.data?.detail || "Failed to save entry.");
        } finally {
            setSaving(false);
        }
    };

    const pillBtn = (active) => ({
        padding: "7px 14px",
        borderRadius: 999,
        border: active ? "1px solid var(--accent)" : "1px solid var(--border)",
        background: active ? "var(--accent-light)" : "#fff",
        color: active ? "var(--accent)" : "var(--text-secondary)",
        fontSize: 12,
        fontWeight: 600,
        cursor: "pointer",
    });

    return (
        <div style={{ maxWidth: 840, margin: "0 auto", paddingBottom: 60 }}>
            <div className="page-header" style={{ marginBottom: 20 }}>
                <div>
                    <h1 className="page-header-title">Today’s Reflection</h1>
                    <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 4 }}>
                        Check in with how you feel, choose your depth, and write at your own pace.
                    </p>
                </div>
                <input
                    type="date"
                    value={entryDate}
                    max={todayStr}
                    onChange={(e) => setEntryDate(e.target.value)}
                    style={{
                        padding: "8px 12px",
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        background: "#fff",
                        fontSize: 13,
                    }}
                />
            </div>

            {/* Check-in Controls */}
            <div
                style={{
                    background: "var(--card-bg)",
                    border: "1px solid var(--border)",
                    borderRadius: 16,
                    padding: 20,
                    marginBottom: 20,
                    display: "flex",
                    flexDirection: "column",
                    gap: 16,
                }}
            >
                <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: 8 }}>
                        How are you arriving today?
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {MOODS.map((m) => (
                            <button key={m.value} type="button" style={pillBtn(mood === m.value)} onClick={() => setMood(m.value)}>
                                {m.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center" }}>
                    <div>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginRight: 10 }}>
                            Time:
                        </span>
                        {TIME_OPTIONS.map((mins) => (
                            <button
                                key={mins}
                                type="button"
                                style={{ ...pillBtn(availableMinutes === mins), marginRight: 6 }}
                                onClick={() => setAvailableMinutes(mins)}
                            >
                                {mins === 15 ? "15+ min" : `${mins} min`}
                            </button>
                        ))}
                    </div>

                    <div>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginRight: 10 }}>
                            Depth:
                        </span>
                        {INTENSITIES.map((item) => (
                            <button
                                key={item.value}
                                type="button"
                                style={{ ...pillBtn(questionIntensity === item.value), marginRight: 6 }}
                                onClick={() => setQuestionIntensity(item.value)}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>

                    <div>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginRight: 8 }}>
                            Mood intensity ({moodIntensity}/5):
                        </span>
                        <input
                            type="range"
                            min={1}
                            max={5}
                            value={moodIntensity}
                            onChange={(e) => setMoodIntensity(Number(e.target.value))}
                        />
                    </div>
                </div>

                <input
                    type="text"
                    placeholder="Optional short mood note (e.g., slept late, big presentation ahead)"
                    value={moodNote}
                    onChange={(e) => setMoodNote(e.target.value)}
                    style={{
                        width: "100%",
                        padding: "9px 12px",
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        background: "#fafafa",
                        fontSize: 13,
                    }}
                />
            </div>

            {/* Prompt Card */}
            <div
                style={{
                    background: "var(--accent-light)",
                    border: "1px solid var(--border)",
                    borderRadius: 16,
                    padding: 20,
                    marginBottom: 20,
                }}
            >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        {freeWriteMode
                            ? "Free Write Mode"
                            : `${questionIntensity} • ${availableMinutes === 15 ? "15+" : availableMinutes} min prompt (${prompt?.source || "curated"})`}
                    </span>
                    <div style={{ display: "flex", gap: 8 }}>
                        {!freeWriteMode && (
                            <>
                                <button
                                    type="button"
                                    disabled={loadingPrompt}
                                    onClick={() => fetchPrompt(seenPromptIds, false)}
                                    style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 8, border: "1px solid var(--border)", background: "#fff", cursor: "pointer", fontSize: 12, fontWeight: 600 }}
                                >
                                    <RefreshCw size={13} /> Swap Prompt
                                </button>
                                {aiDefaultEnabled && (
                                    <button
                                        type="button"
                                        disabled={loadingPrompt}
                                        onClick={() => fetchPrompt(seenPromptIds, true)}
                                        style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 8, border: "1px solid var(--accent)", background: "#fff", color: "var(--accent)", cursor: "pointer", fontSize: 12, fontWeight: 600 }}
                                    >
                                        <Sparkles size={13} /> Tailor with AI
                                    </button>
                                )}
                            </>
                        )}
                        <button
                            type="button"
                            onClick={() => setFreeWriteMode((v) => !v)}
                            style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid var(--border)", background: "#fff", cursor: "pointer", fontSize: 12, fontWeight: 600 }}
                        >
                            {freeWriteMode ? "Use Guided Prompt" : "Free Write"}
                        </button>
                    </div>
                </div>
                {!freeWriteMode && (
                    <p style={{ fontSize: 18, fontWeight: 600, color: "var(--text-primary)", marginTop: 12, lineHeight: 1.45 }}>
                        {loadingPrompt ? "Choosing a thoughtful prompt..." : prompt?.text || "What is on your mind today?"}
                    </p>
                )}
            </div>

            {/* Entry Form */}
            <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <input
                    type="text"
                    placeholder="Entry title (optional)..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    style={{
                        width: "100%",
                        padding: "12px 16px",
                        borderRadius: 12,
                        border: "1px solid var(--border)",
                        background: "#fff",
                        fontSize: 16,
                        fontWeight: 600,
                    }}
                />

                <RichTextEditor
                    content={content}
                    onChange={setContent}
                    placeholder="Write freely—this space is private..."
                    onUploadImage={handleUploadImage}
                    uploading={uploading}
                />

                {attachments.length > 0 && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12 }}>
                        {attachments.map((att) => (
                            <div
                                key={att.id}
                                style={{
                                    position: "relative",
                                    borderRadius: 12,
                                    overflow: "hidden",
                                    border: "1px solid var(--border)",
                                    background: "#fff",
                                }}
                            >
                                <AuthenticatedImage
                                    mediaId={att.id}
                                    alt={att.original_filename}
                                    style={{ width: "100%", height: 130, objectFit: "cover", display: "block" }}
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
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-secondary)", cursor: "pointer" }}>
                        <input
                            type="checkbox"
                            checked={allowAi}
                            onChange={(e) => setAllowAi(e.target.checked)}
                        />
                        Allow optional AI reflection/search on this entry later
                    </label>

                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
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
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                padding: "10px 14px",
                                borderRadius: 10,
                                border: "1px solid var(--border)",
                                background: "#fff",
                                fontSize: 13,
                                fontWeight: 600,
                                cursor: "pointer",
                            }}
                        >
                            <Mic size={15} /> {transcribing ? "Transcribing..." : "Voice Audio"}
                        </button>

                        <button
                            type="submit"
                            disabled={saving}
                            style={{
                                padding: "12px 28px",
                                borderRadius: 12,
                                border: "none",
                                background: "var(--accent)",
                                color: "#fff",
                                fontSize: 14,
                                fontWeight: 600,
                                cursor: "pointer",
                                opacity: saving ? 0.7 : 1,
                            }}
                        >
                            {saving ? "Saving..." : "Save Entry"}
                        </button>
                    </div>
                </div>

                {error && <div style={{ color: "#DC2626", fontSize: 13 }}>{error}</div>}
                {savedBanner && <div style={{ color: "#059669", fontSize: 13 }}>{savedBanner}</div>}
            </form>
        </div>
    );
}
