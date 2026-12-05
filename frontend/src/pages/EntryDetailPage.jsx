import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { deleteEntry, generateFollowups, getEntry, updateEntry } from "../api";
import AuthenticatedImage from "../components/AuthenticatedImage";
import RichTextEditor from "../components/RichTextEditor";
import { ArrowLeft, Edit3, Save, Sparkles, Trash2 } from "lucide-react";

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
            setEntry((prev) => ({ ...prev, allow_ai_processing: true, followup_questions: res.followup_questions }));
        } catch (err) {
            setError(err.response?.data?.detail || "Could not generate follow-up questions. Check your AI Keys in Settings.");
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

    if (loading) return <div style={{ padding: 32, color: "var(--text-muted)" }}>Loading entry...</div>;
    if (!entry) return <div style={{ padding: 32, color: "#DC2626" }}>{error || "Entry not found."}</div>;

    return (
        <div style={{ maxWidth: 820, margin: "0 auto", paddingBottom: 60 }}>
            <Link to="/timeline" className="back-link">
                <ArrowLeft size={16} /> Back to Journal
            </Link>

            <div
                style={{
                    background: "#fff",
                    border: "1px solid var(--border)",
                    borderRadius: 16,
                    padding: 28,
                }}
            >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap", marginBottom: 18 }}>
                    <div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}>
                            <span>{entry.entry_date}</span>
                            {entry.mood && (
                                <span style={{ padding: "2px 10px", borderRadius: 999, background: "var(--accent-light)", color: "var(--accent)", fontWeight: 600, textTransform: "capitalize" }}>
                                    {entry.mood} {entry.mood_intensity ? `(${entry.mood_intensity}/5)` : ""}
                                </span>
                            )}
                            {entry.writing_duration_sec > 0 && (
                                <span>• {Math.max(1, Math.round(entry.writing_duration_sec / 60))} min spent writing</span>
                            )}
                        </div>
                        {editing ? (
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                style={{ width: "100%", padding: "8px 12px", borderRadius: 8, border: "1px solid var(--border)", fontSize: 20, fontWeight: 700 }}
                            />
                        ) : (
                            <h1 style={{ fontSize: 24, fontWeight: 700 }}>{entry.title || "Untitled Reflection"}</h1>
                        )}
                    </div>

                    <div style={{ display: "flex", gap: 8 }}>
                        {editing ? (
                            <button
                                onClick={handleSave}
                                disabled={saving}
                                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, border: "none", background: "var(--accent)", color: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600 }}
                            >
                                <Save size={15} /> {saving ? "Saving..." : "Save"}
                            </button>
                        ) : (
                            <button
                                onClick={() => setEditing(true)}
                                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600 }}
                            >
                                <Edit3 size={15} /> Edit
                            </button>
                        )}
                        <button
                            onClick={handleDelete}
                            style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, border: "1px solid #FECACA", background: "#FEF2F2", color: "#DC2626", cursor: "pointer", fontSize: 13, fontWeight: 600 }}
                        >
                            <Trash2 size={15} /> Delete
                        </button>
                    </div>
                </div>

                {entry.prompt_text_snapshot && (
                    <div style={{ padding: 14, borderRadius: 12, background: "var(--hover-fill)", marginBottom: 18, fontSize: 14, fontStyle: "italic", color: "var(--text-secondary)" }}>
                        Prompt: “{entry.prompt_text_snapshot}”
                    </div>
                )}

                {entry.mood_note && (
                    <div style={{ marginBottom: 16, fontSize: 13, color: "var(--text-muted)" }}>
                        <strong>Mood note:</strong> {entry.mood_note}
                    </div>
                )}

                {editing ? (
                    <RichTextEditor content={content} onChange={setContent} />
                ) : (
                    <div
                        className="tiptap"
                        style={{ lineHeight: 1.7, fontSize: 15, color: "var(--text-primary)" }}
                        dangerouslySetInnerHTML={{ __html: entry.content }}
                    />
                )}

                {entry.attachments?.length > 0 && (
                    <div style={{ marginTop: 24, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 14 }}>
                        {entry.attachments.map((att) => (
                            <AuthenticatedImage
                                key={att.id}
                                mediaId={att.id}
                                alt={att.original_filename}
                                style={{ width: "100%", borderRadius: 12, border: "1px solid var(--border)", objectFit: "cover", maxHeight: 280 }}
                            />
                        ))}
                    </div>
                )}

                {/* Selective AI Reflection Section */}
                <div style={{ marginTop: 28, paddingTop: 20, borderTop: "1px solid var(--border)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                        <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-secondary)", cursor: "pointer" }}>
                            <input
                                type="checkbox"
                                checked={Boolean(entry.allow_ai_processing)}
                                onChange={(e) => handleToggleAiConsent(e.target.checked)}
                            />
                            Allow optional AI reflections & semantic search on this entry
                        </label>

                        <button
                            type="button"
                            disabled={reflecting}
                            onClick={handleReflectDeeper}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                padding: "8px 16px",
                                borderRadius: 10,
                                border: "1px solid var(--accent)",
                                background: "var(--accent-light)",
                                color: "var(--accent)",
                                fontSize: 13,
                                fontWeight: 600,
                                cursor: "pointer",
                            }}
                        >
                            <Sparkles size={15} /> {reflecting ? "Thinking..." : "Reflect Deeper (AI Follow-ups)"}
                        </button>
                    </div>

                    {entry.followup_questions?.length > 0 && (
                        <div style={{ marginTop: 16, padding: 16, borderRadius: 12, background: "var(--hover-fill)" }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", marginBottom: 8 }}>
                                Follow-up Questions
                            </div>
                            <ul style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6, fontSize: 14, color: "var(--text-primary)" }}>
                                {entry.followup_questions.map((q, idx) => (
                                    <li key={idx}>{q}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>

                {error && <div style={{ color: "#DC2626", marginTop: 12, fontSize: 13 }}>{error}</div>}
            </div>
        </div>
    );
}
