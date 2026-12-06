import { getMoodMeta } from "../../design/tokens";

export default function MoodBadge({ mood, intensity = null }) {
    if (!mood) return null;
    const meta = getMoodMeta(mood);
    const bg = meta?.bg || "var(--accent-light)";
    const color = meta?.text || "var(--accent)";

    return (
        <span
            style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "3px 10px",
                borderRadius: 999,
                background: bg,
                color,
                fontSize: 12,
                fontWeight: 600,
                textTransform: "capitalize",
            }}
        >
            {meta?.emoji && <span>{meta.emoji}</span>}
            <span>{meta?.label || mood}</span>
            {intensity ? <span style={{ opacity: 0.75 }}>· {intensity}/5</span> : null}
        </span>
    );
}
