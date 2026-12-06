import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listEntries } from "../api";
import { joyTokens } from "../design/tokens";
import AuthenticatedImage from "../components/AuthenticatedImage";
import EmptyState from "../components/ui/EmptyState";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import MoodBadge from "../components/ui/MoodBadge";
import PageHeader from "../components/ui/PageHeader";
import { BookOpen, Camera, Mic, Plus, Search } from "lucide-react";

const stripHtml = (html = "") => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

function formatGroupDate(iso) {
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (iso === today) return "Today";
    if (iso === yesterday) return "Yesterday";
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
    });
}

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

    const grouped = useMemo(() => {
        const groups = [];
        const map = new Map();
        for (const e of entries) {
            const key = e.entry_date;
            if (!map.has(key)) {
                const bucket = { date: key, label: formatGroupDate(key), items: [] };
                map.set(key, bucket);
                groups.push(bucket);
            }
            map.get(key).items.push(e);
        }
        return groups;
    }, [entries]);

    return (
        <div className="joy-page">
            <PageHeader
                title="Your Journal"
                subtitle="Revisit your entries, photographs, and quiet moments over time."
                action={
                    <Link to="/" className="joy-btn joy-btn--primary joy-btn--pill">
                        <Plus size={16} /> New Entry
                    </Link>
                }
            />

            {/* Search + Mood Chips */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 24 }}>
                <div style={{ position: "relative" }}>
                    <Search size={16} style={{ position: "absolute", left: 14, top: 14, color: "var(--text-muted)" }} />
                    <input
                        type="text"
                        className="joy-input"
                        placeholder="Search entries by word or memory..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        style={{ paddingLeft: 40, background: "#ffffff" }}
                    />
                </div>

                <div className="joy-pill-row joy-pill-scroll">
                    <button
                        type="button"
                        className={`joy-pill ${moodFilter === "" ? "is-active" : ""}`}
                        onClick={() => setMoodFilter("")}
                    >
                        All moods
                    </button>
                    {joyTokens.moods.map((m) => (
                        <button
                            key={m.value}
                            type="button"
                            className={`joy-pill ${moodFilter === m.value ? "is-active" : ""}`}
                            onClick={() => setMoodFilter(moodFilter === m.value ? "" : m.value)}
                        >
                            <span>{m.emoji}</span> {m.label}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <LoadingSkeleton rows={3} />
            ) : grouped.length === 0 ? (
                <EmptyState
                    icon={<BookOpen size={24} />}
                    title={query || moodFilter ? "No matching entries" : "Your pages are waiting"}
                    description={
                        query || moodFilter
                            ? "Try clearing your search or choosing another mood filter."
                            : "Start with a 2-minute check-in or write freely about today."
                    }
                    action={
                        <Link to="/" className="joy-btn joy-btn--primary">
                            Write First Entry
                        </Link>
                    }
                />
            ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
                    {grouped.map((group) => (
                        <section key={group.date}>
                            <div
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 12,
                                    marginBottom: 12,
                                }}
                            >
                                <span
                                    className="joy-serif"
                                    style={{
                                        fontSize: "1.05rem",
                                        fontWeight: 500,
                                        color: "var(--text-secondary)",
                                        whiteSpace: "nowrap",
                                    }}
                                >
                                    {group.label}
                                </span>
                                <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                {group.items.map((entry) => {
                                    const excerpt = stripHtml(entry.content).slice(0, 210);
                                    const thumb = entry.attachments?.[0];
                                    return (
                                        <Link
                                            key={entry.id}
                                            to={`/entry/${entry.id}`}
                                            className="joy-card"
                                            style={{
                                                display: "flex",
                                                gap: 16,
                                                alignItems: "flex-start",
                                                justifyContent: "space-between",
                                                color: "inherit",
                                                padding: 18,
                                            }}
                                        >
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                                                    <MoodBadge mood={entry.mood} intensity={entry.mood_intensity} />
                                                    {entry.question_intensity && (
                                                        <span style={{ fontSize: 12, color: "var(--text-muted)", textTransform: "capitalize" }}>
                                                            {entry.question_intensity}
                                                        </span>
                                                    )}
                                                    {entry.source_type === "voice" && (
                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 12, color: "var(--text-muted)" }}>
                                                            <Mic size={12} /> Voice
                                                        </span>
                                                    )}
                                                    {entry.source_type === "scan" && (
                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 12, color: "var(--text-muted)" }}>
                                                            <Camera size={12} /> Scanned
                                                        </span>
                                                    )}
                                                </div>

                                                <h3 className="joy-serif" style={{ fontSize: "1.25rem", fontWeight: 500, marginBottom: 6, lineHeight: 1.3 }}>
                                                    {entry.title || "Untitled Reflection"}
                                                </h3>

                                                {entry.prompt_text_snapshot && (
                                                    <p style={{ fontSize: 12, fontStyle: "italic", color: "var(--text-muted)", marginBottom: 6 }}>
                                                        “{entry.prompt_text_snapshot}”
                                                    </p>
                                                )}

                                                <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.6 }}>
                                                    {excerpt}
                                                    {excerpt.length >= 210 ? "..." : ""}
                                                </p>
                                            </div>

                                            {thumb && (
                                                <AuthenticatedImage
                                                    mediaId={thumb.id}
                                                    alt={thumb.original_filename}
                                                    style={{
                                                        width: 76,
                                                        height: 76,
                                                        borderRadius: 12,
                                                        objectFit: "cover",
                                                        flexShrink: 0,
                                                        border: "1px solid var(--border)",
                                                    }}
                                                />
                                            )}
                                        </Link>
                                    );
                                })}
                            </div>
                        </section>
                    ))}
                </div>
            )}
        </div>
    );
}
