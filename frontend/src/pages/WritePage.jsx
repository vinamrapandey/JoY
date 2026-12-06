import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createEntry, deleteMedia, getProfile, recommendPrompt, transcribeVoice, uploadMedia } from "../api";
import { getMoodMeta, joyTokens } from "../design/tokens";
import AuthenticatedImage from "../components/AuthenticatedImage";
import RichTextEditor from "../components/RichTextEditor";
import MoodSelector from "../components/ui/MoodSelector";
import PromptCard from "../components/ui/PromptCard";
import { Calendar, Check, Image as ImageIcon, Mic, Sparkles, Trash2, X } from "lucide-react";

function getGreeting() {
    const hr = new Date().getHours();
    if (hr < 12) return "Good morning";
    if (hr < 17) return "Good afternoon";
    return "Good evening";
}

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

    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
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
        <div className="joy-page" style={{ maxWidth: 720 }}>
            <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {/* Warm Editorial Greeting + Top Controls */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
                    <div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", letterSpacing: "0.02em" }}>
                            {getGreeting()}
                        </div>
                        <button
                            type="button"
                            onClick={() => dateInputRef.current?.showPicker?.() || dateInputRef.current?.click()}
                            className="joy-serif"
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 7,
                                background: "none",
                                border: "none",
                                padding: 0,
                                fontSize: "1.45rem",
                                fontWeight: 500,
                                color: "var(--text-primary)",
                                cursor: "pointer",
                            }}
                        >
                            <span>{formatReadableDate(entryDate)}</span>
                            <Calendar size={15} color="var(--text-muted)" />
                        </button>
                        <input
                            ref={dateInputRef}
                            type="date"
                            value={entryDate}
                            max={todayStr}
                            onChange={(e) => setEntryDate(e.target.value)}
                            style={{ position: "absolute", opacity: 0, pointerEvents: "none", width: 1, height: 1 }}
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={saving}
                        className="joy-btn joy-btn--primary joy-btn--pill"
                        style={{ minHeight: 40, padding: "8px 20px" }}
                    >
                        {savedFeedback ? (
                            <>
                                <Check size={15} /> Saved
                            </>
                        ) : saving ? (
                            "Saving..."
                        ) : (
                            "Save"
                        )}
                    </button>
                </div>

                {/* Low-Effort Check-In Bar + Media / AI Pills */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <button
                            type="button"
                            onClick={() => setShowCheckin((v) => !v)}
                            className={`joy-pill ${showCheckin ? "is-active" : ""}`}
                            style={{ minHeight: 38 }}
                        >
                            <span>{activeMood.emoji}</span>
                            <span>{activeMood.label}</span>
                            <span style={{ opacity: 0.65, fontSize: 12 }}>· {availableMinutes === 15 ? "15m+" : `${availableMinutes}m`}</span>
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
                            className="joy-pill"
                            style={{ minHeight: 38 }}
                            title="Attach Photo"
                        >
                            <ImageIcon size={15} /> {uploading ? "Adding..." : "Photo"}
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
                            className="joy-pill"
                            style={{ minHeight: 38 }}
                            title="Voice Note"
                        >
                            <Mic size={15} /> {transcribing ? "Transcribing..." : "Voice"}
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => setAllowAi((v) => !v)}
                        className={`joy-pill ${allowAi ? "is-active" : ""}`}
                        style={{ minHeight: 38, fontSize: 12 }}
                        title="Allow optional AI reflection & search on this entry"
                    >
                        <Sparkles size={14} /> AI {allowAi ? "On" : "Off"}
                    </button>
                </div>

                {/* Collapsible Mood, Time & Depth Drawer */}
                {showCheckin && (
                    <div className="joy-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span className="joy-label" style={{ marginBottom: 0 }}>How are you arriving?</span>
                            <button
                                type="button"
                                onClick={() => setShowCheckin(false)}
                                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}
                                aria-label="Close check-in"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <MoodSelector value={mood} onChange={setMood} scrollable={false} />

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
                            <div>
                                <span className="joy-label">Available Time</span>
                                <div className="joy-pill-row">
                                    {joyTokens.timeOptions.map((t) => (
                                        <button
                                            key={t.mins}
                                            type="button"
                                            className={`joy-pill ${availableMinutes === t.mins ? "is-active" : ""}`}
                                            style={{ minHeight: 36, padding: "5px 12px" }}
                                            onClick={() => setAvailableMinutes(t.mins)}
                                        >
                                            {t.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <span className="joy-label">Emotional Depth</span>
                                <div className="joy-pill-row">
                                    {joyTokens.intensities.map((item) => (
                                        <button
                                            key={item.value}
                                            type="button"
                                            className={`joy-pill ${questionIntensity === item.value ? "is-active" : ""}`}
                                            style={{ minHeight: 36, padding: "5px 12px" }}
                                            onClick={() => setQuestionIntensity(item.value)}
                                            title={item.description}
                                        >
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <span style={{ fontSize: 12, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                                Mood intensity {moodIntensity}/5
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

                {/* Unobtrusive Prompt Card */}
                {showPrompt ? (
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
                ) : (
                    <div>
                        <button type="button" onClick={() => setShowPrompt(true)} className="joy-pill" style={{ minHeight: 36 }}>
                            <Sparkles size={14} /> Show a writing prompt
                        </button>
                    </div>
                )}

                {/* Distraction-Free Paper Canvas */}
                <div className="joy-card" style={{ padding: "22px 20px" }}>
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
                                        style={{ width: "100%", height: 112, objectFit: "cover", display: "block" }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveAttachment(att.id)}
                                        title="Remove image"
                                        style={{
                                            position: "absolute",
                                            top: 6,
                                            right: 6,
                                            background: "rgba(28,25,23,0.7)",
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
                        className="joy-serif"
                        style={{
                            width: "100%",
                            border: "none",
                            outline: "none",
                            background: "transparent",
                            fontSize: "1.6rem",
                            fontWeight: 500,
                            color: "var(--text-primary)",
                            marginBottom: 10,
                        }}
                    />

                    <RichTextEditor
                        content={content}
                        onChange={setContent}
                        placeholder="What's on your mind?"
                        minimal
                    />
                </div>

                {error && <div style={{ color: "#DC2626", fontSize: 13 }}>{error}</div>}
            </form>
        </div>
    );
}
