import { joyTokens } from "../../design/tokens";

export default function MoodSelector({ value, onChange, scrollable = true }) {
    return (
        <div className={`joy-pill-row ${scrollable ? "joy-pill-scroll" : ""}`}>
            {joyTokens.moods.map((m) => (
                <button
                    key={m.value}
                    type="button"
                    className={`joy-pill ${value === m.value ? "is-active" : ""}`}
                    onClick={() => onChange(m.value)}
                    aria-pressed={value === m.value}
                >
                    <span>{m.emoji}</span>
                    <span>{m.label}</span>
                </button>
            ))}
        </div>
    );
}
