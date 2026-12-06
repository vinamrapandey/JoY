import { useEffect, useMemo, useState } from "react";
import { deleteReflection, generateReflection, getMoodStats, listReflections } from "../api";
import { getMoodMeta } from "../design/tokens";
import EmptyState from "../components/ui/EmptyState";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import MoodBadge from "../components/ui/MoodBadge";
import PageHeader from "../components/ui/PageHeader";
import { BookOpenCheck, Calendar, ChevronLeft, ChevronRight, Sparkles, Trash2 } from "lucide-react";

export default function ReflectionsPage() {
    const today = new Date().toISOString().slice(0, 10);
    const thirtyAgo = new Date(Date.now() - 29 * 86400 * 1000).toISOString().slice(0, 10);

    const [stats, setStats] = useState(null);
    const [loadingStats, setLoadingStats] = useState(true);
    const [reports, setReports] = useState([]);
    const [periodType, setPeriodType] = useState("monthly");
    const [startDate, setStartDate] = useState(thirtyAgo);
    const [endDate, setEndDate] = useState(today);
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState("");
    const [calMonth, setCalMonth] = useState(() => {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), 1);
    });

    useEffect(() => {
        getMoodStats(90)
            .then(setStats)
            .catch(() => {})
            .finally(() => setLoadingStats(false));
        listReflections().then(setReports).catch(() => {});
    }, []);

    const moodByDate = useMemo(() => {
        const map = {};
        for (const pt of stats?.timeline || []) {
            if (pt.entry_date && pt.mood) {
                map[pt.entry_date] = pt.mood;
            }
        }
        return map;
    }, [stats]);

    const calendarCells = useMemo(() => {
        const year = calMonth.getFullYear();
        const month = calMonth.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const cells = Array(firstDay).fill(null);
        for (let day = 1; day <= daysInMonth; day++) {
            const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            cells.push({ day, iso, mood: moodByDate[iso] || null });
        }
        return cells;
    }, [calMonth, moodByDate]);

    const handleGenerate = async (e) => {
        e.preventDefault();
        setGenerating(true);
        setError("");
        try {
            const report = await generateReflection({
                period_type: periodType,
                period_start: startDate,
                period_end: endDate,
            });
            setReports((prev) => [report, ...prev]);
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                    "Could not generate reflection. Ensure consenting entries exist in this range and an AI key is set in Settings."
            );
        } finally {
            setGenerating(false);
        }
    };

    const handleDelete = async (id) => {
        await deleteReflection(id);
        setReports((prev) => prev.filter((r) => r.id !== id));
    };

    const totalMoodEntries = Object.values(stats?.mood_counts || {}).reduce((acc, n) => acc + n, 0);

    return (
        <div className="joy-page">
            <PageHeader
                title="Reflections & Insights"
                subtitle="Gentle patterns from your check-ins, plus personal summaries over consenting entries."
            />

            {/* Deterministic Mood Analytics + Calendar */}
            {loadingStats ? (
                <LoadingSkeleton rows={2} />
            ) : (
                stats && (
                    <div className="joy-card" style={{ marginBottom: 22 }}>
                        <div className="joy-label" style={{ marginBottom: 14 }}>
                            90-Day Snapshot (Local Only · Zero AI)
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 18 }}>
                            <div className="joy-surface-muted" style={{ textAlign: "center" }}>
                                <div className="joy-serif" style={{ fontSize: "1.6rem", fontWeight: 500 }}>{stats.total_entries}</div>
                                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Entries</div>
                            </div>
                            <div className="joy-surface-muted" style={{ textAlign: "center" }}>
                                <div className="joy-serif" style={{ fontSize: "1.6rem", fontWeight: 500 }}>{stats.total_writing_minutes}m</div>
                                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Writing</div>
                            </div>
                            <div className="joy-surface-muted" style={{ textAlign: "center" }}>
                                <div className="joy-serif" style={{ fontSize: "1.6rem", fontWeight: 500 }}>
                                    {stats.avg_mood_intensity ? `${stats.avg_mood_intensity}/5` : "—"}
                                </div>
                                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Avg Depth</div>
                            </div>
                        </div>

                        {/* Proportional Mood Distribution Bar */}
                        {totalMoodEntries > 0 && (
                            <div style={{ marginBottom: 18 }}>
                                <div style={{ display: "flex", height: 10, borderRadius: 999, overflow: "hidden", gap: 2, marginBottom: 12 }}>
                                    {Object.entries(stats.mood_counts).map(([mood, count]) => {
                                        const meta = getMoodMeta(mood);
                                        return (
                                            <div
                                                key={mood}
                                                title={`${mood}: ${count}`}
                                                style={{
                                                    width: `${(count / totalMoodEntries) * 100}%`,
                                                    background: meta?.text || "var(--accent)",
                                                    opacity: 0.78,
                                                }}
                                            />
                                        );
                                    })}
                                </div>
                                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                                    {Object.entries(stats.mood_counts).map(([mood, count]) => (
                                        <span key={mood} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                            <MoodBadge mood={mood} />
                                            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>×{count}</span>
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Monthly Mood Calendar */}
                        <div style={{ borderTop: "1px solid var(--border)", paddingTop: 18 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                                <span className="joy-serif" style={{ fontSize: "1.15rem", fontWeight: 500 }}>
                                    {calMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
                                </span>
                                <div style={{ display: "flex", gap: 6 }}>
                                    <button
                                        type="button"
                                        onClick={() => setCalMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                                        className="joy-btn joy-btn--sm"
                                        style={{ padding: 6 }}
                                        aria-label="Previous month"
                                    >
                                        <ChevronLeft size={16} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCalMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                                        className="joy-btn joy-btn--sm"
                                        style={{ padding: 6 }}
                                        aria-label="Next month"
                                    >
                                        <ChevronRight size={16} />
                                    </button>
                                </div>
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, textAlign: "center" }}>
                                {["S", "M", "T", "W", "T", "F", "S"].map((lbl, idx) => (
                                    <div key={idx} style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", paddingBottom: 4 }}>
                                        {lbl}
                                    </div>
                                ))}
                                {calendarCells.map((cell, idx) => {
                                    if (!cell) return <div key={`empty-${idx}`} />;
                                    const meta = getMoodMeta(cell.mood);
                                    return (
                                        <div
                                            key={cell.iso}
                                            title={cell.mood ? `${cell.iso}: ${cell.mood}` : cell.iso}
                                            style={{
                                                minHeight: 40,
                                                borderRadius: 12,
                                                background: meta ? meta.bg : "var(--bg-secondary)",
                                                color: meta ? meta.text : "var(--text-muted)",
                                                display: "flex",
                                                flexDirection: "column",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                fontSize: meta ? 16 : 12,
                                                fontWeight: 500,
                                            }}
                                        >
                                            {meta ? meta.emoji : cell.day}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )
            )}

            {/* Personal Letter / Period Reflection Generator */}
            <form onSubmit={handleGenerate} className="joy-card" style={{ marginBottom: 22 }}>
                <h2 className="joy-serif" style={{ fontSize: "1.25rem", fontWeight: 500, marginBottom: 4 }}>
                    Write a Personal Period Summary
                </h2>
                <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 16 }}>
                    Synthesizes themes across entries where AI reflection consent is enabled. Uses your BYOK key or server key.
                </p>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, alignItems: "end" }}>
                    <div>
                        <label className="joy-label">Period</label>
                        <select className="joy-select" value={periodType} onChange={(e) => setPeriodType(e.target.value)}>
                            <option value="weekly">Weekly</option>
                            <option value="monthly">Monthly</option>
                            <option value="custom">Custom Range</option>
                        </select>
                    </div>
                    <div>
                        <label className="joy-label">From</label>
                        <input type="date" className="joy-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                    </div>
                    <div>
                        <label className="joy-label">To</label>
                        <input type="date" className="joy-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                    </div>
                    <button type="submit" disabled={generating} className="joy-btn joy-btn--primary">
                        <Sparkles size={15} /> {generating ? "Writing..." : "Reflect"}
                    </button>
                </div>

                {error && <div style={{ color: "#DC2626", fontSize: 13, marginTop: 12 }}>{error}</div>}
            </form>

            {/* Saved Reflection Letters */}
            {reports.length === 0 ? (
                <EmptyState
                    icon={<BookOpenCheck size={22} />}
                    title="No reflection letters yet"
                    description="Choose a week or month above to receive a gentle summary of recurring themes in your consenting entries."
                />
            ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    {reports.map((rep) => (
                        <article key={rep.id} className="joy-card" style={{ padding: "24px 22px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
                                <div>
                                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-muted)" }}>
                                        <Calendar size={13} /> {rep.period_start} → {rep.period_end} · {rep.entry_count} entries
                                        {rep.excluded_private_count > 0 && ` (${rep.excluded_private_count} private excluded)`}
                                    </div>
                                    <h3 className="joy-serif" style={{ fontSize: "1.4rem", fontWeight: 500, marginTop: 4 }}>
                                        {rep.title}
                                    </h3>
                                </div>
                                <button
                                    onClick={() => handleDelete(rep.id)}
                                    style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: 4 }}
                                    title="Delete reflection"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>

                            {rep.themes?.length > 0 && (
                                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
                                    {rep.themes.map((t, i) => (
                                        <span
                                            key={i}
                                            style={{
                                                padding: "4px 11px",
                                                borderRadius: 999,
                                                background: "var(--bg)",
                                                border: "1px solid var(--border)",
                                                fontSize: 12,
                                                color: "var(--text-secondary)",
                                            }}
                                        >
                                            {t}
                                        </span>
                                    ))}
                                </div>
                            )}

                            <div style={{ whiteSpace: "pre-wrap", fontSize: 15, lineHeight: 1.75, color: "var(--text-primary)" }}>
                                {rep.summary_markdown}
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}
