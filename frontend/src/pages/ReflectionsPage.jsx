import { useEffect, useMemo, useState } from "react";
import { deleteReflection, generateReflection, getMoodStats, listReflections } from "../api";
import { Calendar, ChevronLeft, ChevronRight, Sparkles, Trash2 } from "lucide-react";

const MOOD_EMOJI = {
    calm: "😌",
    grateful: "🙏",
    hopeful: "🌱",
    energized: "⚡",
    tired: "😴",
    anxious: "😰",
    overwhelmed: "😵",
    sad: "😔",
};

export default function ReflectionsPage() {
    const today = new Date().toISOString().slice(0, 10);
    const thirtyAgo = new Date(Date.now() - 29 * 86400 * 1000).toISOString().slice(0, 10);

    const [stats, setStats] = useState(null);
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

    const loadAll = () => {
        getMoodStats(90).then(setStats).catch(() => {});
        listReflections().then(setReports).catch(() => {});
    };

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

    useEffect(() => {
        loadAll();
    }, []);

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
                    "Could not generate reflection. Ensure consenting entries exist and an AI key is set in Settings."
            );
        } finally {
            setGenerating(false);
        }
    };

    const handleDelete = async (id) => {
        await deleteReflection(id);
        setReports((prev) => prev.filter((r) => r.id !== id));
    };

    return (
        <div style={{ maxWidth: 920, margin: "0 auto", paddingBottom: 60 }}>
            <div className="page-header">
                <div>
                    <h1 className="page-header-title">Mood Insights & Reflections</h1>
                    <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 4 }}>
                        Deterministic mood patterns across all entries, plus opt-in weekly or monthly AI summaries.
                    </p>
                </div>
            </div>

            {/* Deterministic Mood Stats (zero AI) */}
            {stats && (
                <div
                    style={{
                        background: "#fff",
                        border: "1px solid var(--border)",
                        borderRadius: 16,
                        padding: 22,
                        marginBottom: 24,
                    }}
                >
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: 14 }}>
                        Last 30 Days (Local Analytics — Zero AI)
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14, marginBottom: 18 }}>
                        <div style={{ padding: 14, borderRadius: 12, background: "var(--hover-fill)" }}>
                            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Entries Written</div>
                            <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{stats.total_entries}</div>
                        </div>
                        <div style={{ padding: 14, borderRadius: 12, background: "var(--hover-fill)" }}>
                            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Time Reflecting</div>
                            <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{stats.total_writing_minutes}m</div>
                        </div>
                        <div style={{ padding: 14, borderRadius: 12, background: "var(--hover-fill)" }}>
                            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Avg Mood Intensity</div>
                            <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>
                                {stats.avg_mood_intensity ? `${stats.avg_mood_intensity}/5` : "—"}
                            </div>
                        </div>
                    </div>

                    {Object.keys(stats.mood_counts || {}).length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
                            {Object.entries(stats.mood_counts).map(([mood, count]) => (
                                <span
                                    key={mood}
                                    style={{
                                        padding: "6px 12px",
                                        borderRadius: 999,
                                        background: "var(--accent-light)",
                                        color: "var(--accent)",
                                        fontSize: 12,
                                        fontWeight: 600,
                                        textTransform: "capitalize",
                                    }}
                                >
                                    {MOOD_EMOJI[mood] || ""} {mood}: {count}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Monthly Mood Calendar (Pixel Journal inspired) */}
                    <div style={{ borderTop: "1px solid var(--border)", paddingTop: 16 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                            <span style={{ fontSize: 15, fontWeight: 700 }}>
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
                            {calendarCells.map((cell, idx) =>
                                cell ? (
                                    <div
                                        key={cell.iso}
                                        title={cell.mood ? `${cell.iso}: ${cell.mood}` : cell.iso}
                                        style={{
                                            minHeight: 38,
                                            borderRadius: 10,
                                            background: cell.mood ? "var(--accent-light)" : "var(--bg-secondary)",
                                            display: "flex",
                                            flexDirection: "column",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            fontSize: cell.mood ? 16 : 12,
                                            color: "var(--text-secondary)",
                                            fontWeight: 500,
                                        }}
                                    >
                                        {cell.mood ? MOOD_EMOJI[cell.mood] || cell.day : cell.day}
                                    </div>
                                ) : (
                                    <div key={`empty-${idx}`} />
                                )
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Generate Reflection Report */}
            <form
                onSubmit={handleGenerate}
                style={{
                    background: "#fff",
                    border: "1px solid var(--border)",
                    borderRadius: 16,
                    padding: 22,
                    marginBottom: 24,
                }}
            >
                <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>Generate Period Reflection (Opt-in AI)</div>
                <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 16 }}>
                    Only entries where you enabled AI consent are included. Uses your BYOK key from Settings or server key.
                </p>

                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
                    <div>
                        <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginBottom: 4 }}>
                            Period
                        </label>
                        <select
                            value={periodType}
                            onChange={(e) => setPeriodType(e.target.value)}
                            style={{ padding: "9px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "#fff" }}
                        >
                            <option value="weekly">Weekly</option>
                            <option value="monthly">Monthly</option>
                            <option value="custom">Custom Range</option>
                        </select>
                    </div>
                    <div>
                        <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginBottom: 4 }}>
                            From
                        </label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid var(--border)" }}
                        />
                    </div>
                    <div>
                        <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginBottom: 4 }}>
                            To
                        </label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid var(--border)" }}
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={generating}
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "10px 18px",
                            borderRadius: 10,
                            border: "none",
                            background: "var(--accent)",
                            color: "#fff",
                            fontWeight: 600,
                            fontSize: 13,
                            cursor: "pointer",
                        }}
                    >
                        <Sparkles size={15} /> {generating ? "Synthesizing..." : "Generate Report"}
                    </button>
                </div>

                {error && <div style={{ color: "#DC2626", fontSize: 13, marginTop: 12 }}>{error}</div>}
            </form>

            {/* Saved Reports */}
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {reports.map((rep) => (
                    <div
                        key={rep.id}
                        style={{
                            background: "#fff",
                            border: "1px solid var(--border)",
                            borderRadius: 16,
                            padding: 24,
                        }}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 10 }}>
                            <div>
                                <div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 12, color: "var(--text-muted)" }}>
                                    <Calendar size={14} /> {rep.period_start} to {rep.period_end} • {rep.entry_count} entries
                                    {rep.excluded_private_count > 0 && ` (${rep.excluded_private_count} private excluded)`}
                                </div>
                                <h3 style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>{rep.title}</h3>
                            </div>
                            <button
                                onClick={() => handleDelete(rep.id)}
                                style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
                                title="Delete report"
                            >
                                <Trash2 size={16} />
                            </button>
                        </div>

                        {rep.themes?.length > 0 && (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                                {rep.themes.map((t, i) => (
                                    <span key={i} style={{ padding: "4px 10px", borderRadius: 999, background: "var(--hover-fill)", fontSize: 12, fontWeight: 500 }}>
                                        {t}
                                    </span>
                                ))}
                            </div>
                        )}

                        <div style={{ whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.65, color: "var(--text-secondary)" }}>
                            {rep.summary_markdown}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
