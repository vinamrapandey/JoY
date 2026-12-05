import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listEntries } from "../api";
import { Calendar, Image as ImageIcon, Plus, Search } from "lucide-react";

const stripHtml = (html = "") => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

export default function TimelinePage() {
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [moodFilter, setMoodFilter] = useState("");
    const [query, setQuery] = useState("");

    useEffect(() => {
        setLoading(true);
        listEntries({
            mood: moodFilter || undefined,
            q: query || undefined,
        })
            .then(setEntries)
            .catch(() => setEntries([]))
            .finally(() => setLoading(false));
    }, [moodFilter, query]);

    return (
        <div style={{ maxWidth: 920, margin: "0 auto", paddingBottom: 48 }}>
            <div className="page-header">
                <div>
                    <h1 className="page-header-title">Your Journal</h1>
                    <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 4 }}>
                        Browse and revisit past reflections chronologically.
                    </p>
                </div>
                <Link
                    to="/"
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "10px 18px",
                        borderRadius: 10,
                        background: "var(--accent)",
                        color: "#fff",
                        fontWeight: 600,
                        fontSize: 13,
                    }}
                >
                    <Plus size={16} /> New Entry
                </Link>
            </div>

            <div style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap" }}>
                <div style={{ position: "relative", flex: "1 1 260px" }}>
                    <Search size={16} style={{ position: "absolute", left: 12, top: 11, color: "var(--text-muted)" }} />
                    <input
                        type="text"
                        placeholder="Filter entries by keyword..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        style={{
                            width: "100%",
                            padding: "9px 12px 9px 36px",
                            borderRadius: 10,
                            border: "1px solid var(--border)",
                            background: "#fff",
                            fontSize: 13,
                        }}
                    />
                </div>

                <select
                    value={moodFilter}
                    onChange={(e) => setMoodFilter(e.target.value)}
                    style={{
                        padding: "9px 14px",
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        background: "#fff",
                        fontSize: 13,
                    }}
                >
                    <option value="">All moods</option>
                    <option value="calm">Calm</option>
                    <option value="grateful">Grateful</option>
                    <option value="hopeful">Hopeful</option>
                    <option value="energized">Energized</option>
                    <option value="tired">Tired</option>
                    <option value="anxious">Anxious</option>
                    <option value="overwhelmed">Overwhelmed</option>
                    <option value="sad">Sad</option>
                </select>
            </div>

            {loading ? (
                <div style={{ color: "var(--text-muted)", padding: 24 }}>Loading entries...</div>
            ) : entries.length === 0 ? (
                <div
                    style={{
                        background: "#fff",
                        border: "1px solid var(--border)",
                        borderRadius: 16,
                        padding: 40,
                        textAlign: "center",
                    }}
                >
                    <h3 style={{ fontSize: 17, fontWeight: 600, marginBottom: 8 }}>No entries yet</h3>
                    <p style={{ color: "var(--text-muted)", fontSize: 13, marginBottom: 20 }}>
                        Start with a 2-minute check-in or free-write whatever is on your mind.
                    </p>
                    <Link
                        to="/"
                        style={{
                            display: "inline-block",
                            padding: "10px 20px",
                            borderRadius: 10,
                            background: "var(--accent)",
                            color: "#fff",
                            fontWeight: 600,
                            fontSize: 13,
                        }}
                    >
                        Write First Entry
                    </Link>
                </div>
            ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    {entries.map((entry) => {
                        const excerpt = stripHtml(entry.content).slice(0, 220);
                        return (
                            <Link
                                key={entry.id}
                                to={`/entry/${entry.id}`}
                                style={{
                                    display: "block",
                                    background: "#fff",
                                    border: "1px solid var(--border)",
                                    borderRadius: 14,
                                    padding: 20,
                                    color: "inherit",
                                }}
                            >
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, flexWrap: "wrap", gap: 8 }}>
                                    <div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 12, color: "var(--text-muted)" }}>
                                        <Calendar size={14} />
                                        <span>{entry.entry_date}</span>
                                        {entry.mood && (
                                            <span
                                                style={{
                                                    padding: "2px 10px",
                                                    borderRadius: 999,
                                                    background: "var(--accent-light)",
                                                    color: "var(--accent)",
                                                    fontWeight: 600,
                                                    textTransform: "capitalize",
                                                }}
                                            >
                                                {entry.mood}
                                            </span>
                                        )}
                                        {entry.question_intensity && (
                                            <span style={{ textTransform: "capitalize" }}>• {entry.question_intensity}</span>
                                        )}
                                    </div>
                                    {entry.attachments?.length > 0 && (
                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--text-muted)" }}>
                                            <ImageIcon size={14} /> {entry.attachments.length}
                                        </span>
                                    )}
                                </div>

                                <h3 style={{ fontSize: 17, fontWeight: 600, marginBottom: 6 }}>
                                    {entry.title || "Untitled Reflection"}
                                </h3>
                                {entry.prompt_text_snapshot && (
                                    <p style={{ fontSize: 12, fontStyle: "italic", color: "var(--text-muted)", marginBottom: 6 }}>
                                        Prompt: “{entry.prompt_text_snapshot}”
                                    </p>
                                )}
                                <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.55 }}>
                                    {excerpt}
                                    {excerpt.length >= 220 ? "..." : ""}
                                </p>
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
