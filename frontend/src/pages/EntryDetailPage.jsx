import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { deleteEntry, generateFollowups, getEntry, updateEntry } from "../api";
import AuthenticatedImage from "../components/AuthenticatedImage";
import RichTextEditor from "../components/RichTextEditor";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import MoodBadge from "../components/ui/MoodBadge";
import { ArrowLeft, Edit3, Lock, Save, Sparkles, Trash2 } from "lucide-react";

function formatLongDate(iso) {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
    });
}

export default function EntryDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [entry, setEntry] = useState(null);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [saving, setSaving] = useState(false);
    const [reflecting, setReflecting] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        getEntry(id)
            .then((data) => {
                setEntry(data);
                setTitle(data.title || "");
                setContent(data.content || "");
            })
            .catch(() => setError("Entry not found."))
            .finally(() => setLoading(false));
    }, [id]);

    const handleSave = async () => {
        setSaving(true);
        setError("");
        try {
            const updated = await updateEntry(id, { title, content });
            setEntry(updated);
            setEditing(false);
        } catch (err) {
            setError(err.response?.data?.detail || "Could not update entry.");
        } finally {
            setSaving(false);
        }
    };

    const handleToggleAiConsent = async (checked) => {
        setError("");
        try {
            const updated = await updateEntry(id, { allow_ai_processing: checked });
            setEntry(updated);
        } catch (err) {
            setError(err.response?.data?.detail || "Could not update privacy setting.");
        }
    };

    const handleReflectDeeper = async () => {
        setReflecting(true);
        setError("");
        try {
            if (!entry.allow_ai_processing) {
                const updated = await updateEntry(id, { allow_ai_processing: true });
                setEntry(updated);
            }
            const res = await generateFollowups(id);
            setEntry((prev) => ({
                ...prev,
                allow_ai_processing: true,
                followup_questions: res.followup_questions,
            }));
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                    "Could not generate follow-up questions. Check your AI Keys in Settings."
            );
        } finally {
            setReflecting(false);
        }
    };

    const handleDelete = async () => {
        if (!window.confirm("Permanently delete this journal entry and its attached photos? This cannot be undone.")) {
            return;
        }
        await deleteEntry(id);
        navigate("/timeline");
    };

    if (loading) {
        return (
            <div className="joy-page">
                <LoadingSkeleton rows={2} />
            </div>
        );
    }

    if (!entry) {
        return <div className="joy-page" style={{ color: "#DC2626", paddingTop: 24 }}>{error || "Entry not found."}</div>;
    }

    return (
        <div className="joy-page" style={{ maxWidth: 740 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <Link to="/timeline" className="back-link" style={{ marginBottom: 0 }}>
                    <ArrowLeft size={16} /> Journal
                </Link>

                <div style={{ display: "flex", gap: 8 }}>
                    {editing ? (
                        <button onClick={handleSave} disabled={saving} className="joy-btn joy-btn--primary joy-btn--sm">
                            <Save size={14} /> {saving ? "Saving..." : "Save"}
                        </button>
                    ) : (
                        <button onClick={() => setEditing(true)} className="joy-btn joy-btn--sm">
                            <Edit3 size={14} /> Edit
                        </button>
                    )}
                    <button onClick={handleDelete} className="joy-btn joy-btn--danger joy-btn--sm" aria-label="Delete entry">
                        <Trash2 size={14} />
                    </button>
                </div>
            </div>

            <article className="joy-card" style={{ padding: "28px 24px" }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 12 }}>
                    <span style={{ fontSize: 13, fontWeight: 500, color: "var(--text-muted)" }}>
                        {formatLongDate(entry.entry_date)}
                    </span>
                    <MoodBadge mood={entry.mood} intensity={entry.mood_intensity} />
                    {entry.writing_duration_sec > 0 && (
                        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                            {Math.max(1, Math.round(entry.writing_duration_sec / 60))} min writing
                        </span>
                    )}
                </div>

                {editing ? (
                    <input
                        type="text"
                        className="joy-input joy-serif"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        style={{ fontSize: "1.6rem", fontWeight: 500, marginBottom: 14 }}
                    />
                ) : (
                    <h1 className="joy-serif" style={{ fontSize: "1.9rem", fontWeight: 500, lineHeight: 1.25, marginBottom: 16 }}>
                        {entry.title || "Untitled Reflection"}
                    </h1>
                )}

                {entry.prompt_text_snapshot && (
                    <div
                        className="joy-serif"
                        style={{
                            padding: "12px 16px",
                            borderLeft: "3px solid var(--accent)",
                            background: "var(--bg)",
                            borderRadius: "0 12px 12px 0",
                            marginBottom: 18,
                            fontSize: "1.02rem",
                            fontStyle: "italic",
                            color: "var(--text-secondary)",
                        }}
                    >
                        “{entry.prompt_text_snapshot}”
                    </div>
                )}

                {entry.mood_note && (
                    <div style={{ marginBottom: 16, fontSize: 13, color: "var(--text-muted)" }}>
                        <strong>Check-in note:</strong> {entry.mood_note}
                    </div>
                )}

                {entry.attachments?.length > 0 && (
                    <div style={{ marginBottom: 20, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>
                        {entry.attachments.map((att) => (
                            <AuthenticatedImage
                                key={att.id}
                                mediaId={att.id}
                                alt={att.original_filename}
                                style={{
                                    width: "100%",
                                    borderRadius: 14,
                                    border: "1px solid var(--border)",
                                    objectFit: "cover",
                                    maxHeight: 320,
                                }}
                            />
                        ))}
                    </div>
                )}

                {editing ? (
                    <RichTextEditor content={content} onChange={setContent} minimal />
                ) : (
                    <div
                        className="tiptap"
                        style={{ fontSize: "1.03rem", lineHeight: 1.8, color: "var(--text-primary)", minHeight: "auto" }}
                        dangerouslySetInnerHTML={{ __html: entry.content }}
                    />
                )}

                {/* Privacy & Selective AI Reflection */}
                <div style={{ marginTop: 28, paddingTop: 18, borderTop: "1px solid var(--border)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                        <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-secondary)", cursor: "pointer" }}>
                            <input
                                type="checkbox"
                                checked={Boolean(entry.allow_ai_processing)}
                                onChange={(e) => handleToggleAiConsent(e.target.checked)}
                                style={{ width: 16, height: 16, accentColor: "var(--accent)" }}
                            />
                            <Lock size={13} color="var(--text-muted)" />
                            Allow optional AI reflections & search on this entry
                        </label>

                        <button
                            type="button"
                            disabled={reflecting}
                            onClick={handleReflectDeeper}
                            className="joy-btn joy-btn--soft joy-btn--sm"
                        >
                            <Sparkles size={14} /> {reflecting ? "Thinking..." : "Reflect Deeper"}
                        </button>
                    </div>

                    {entry.followup_questions?.length > 0 && (
                        <div className="joy-surface-muted" style={{ marginTop: 16 }}>
                            <div className="joy-label" style={{ color: "var(--accent)" }}>
                                Follow-up Reflections
                            </div>
                            <ul style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 8, fontSize: 14, color: "var(--text-primary)" }}>
                                {entry.followup_questions.map((q, idx) => (
                                    <li key={idx} className="joy-serif" style={{ fontSize: "1.05rem" }}>{q}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>

                {error && <div style={{ color: "#DC2626", marginTop: 12, fontSize: 13 }}>{error}</div>}
            </article>
        </div>
    );
}
