/**
 * JoY Journal — Hygge Design System Tokens
 * Warm honey-cream, oat, and espresso palette designed for cozy,
 * distraction-free journaling across Web, iOS, and Android.
 */
export const joyTokens = {
    colors: {
        bgCanvas: "#F8F2E7",
        bgSurface: "#FFFFFF",
        bgMuted: "#F5ECE0",
        bgOatPill: "#FDF6EB",
        border: "#EAE0D0",
        borderSubtle: "#F0E7D8",
        accent: "#C89B54",
        accentSoft: "#F3E3C7",
        accentPressed: "#B0843F",
        textPrimary: "#1F1A17",
        textSecondary: "#574F49",
        textMuted: "#8C8278",
        danger: "#DC2626",
        dangerSoft: "#FEF2F2",
        success: "#059669",
    },
    fonts: {
        serif: "'Newsreader', Georgia, 'Times New Roman', serif",
        sans: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    },
    moods: [
        { value: "calm", label: "Calm", emoji: "😌", bg: "#EEF5F0", text: "#26644B" },
        { value: "grateful", label: "Grateful", emoji: "🙏", bg: "#FDF3E1", text: "#9A6218" },
        { value: "hopeful", label: "Hopeful", emoji: "🌱", bg: "#EEF2FA", text: "#3E4A89" },
        { value: "energized", label: "Energized", emoji: "⚡", bg: "#ECF7F1", text: "#166D49" },
        { value: "tired", label: "Tired", emoji: "😴", bg: "#F2EFEA", text: "#5C544D" },
        { value: "anxious", label: "Anxious", emoji: "😰", bg: "#FDF0E4", text: "#B05018" },
        { value: "overwhelmed", label: "Overwhelmed", emoji: "😵", bg: "#FCECEB", text: "#B22B27" },
        { value: "sad", label: "Sad", emoji: "😔", bg: "#EDF3FA", text: "#255899" },
    ],
    intensities: [
        { value: "gentle", label: "Gentle", description: "Light, everyday reflection" },
        { value: "reflective", label: "Reflective", description: "Explore thoughts & feelings" },
        { value: "deep", label: "Deep", description: "Recurring patterns & inner clarity" },
    ],
    timeOptions: [
        { mins: 2, label: "2 min" },
        { mins: 5, label: "5 min" },
        { mins: 15, label: "15+ min" },
    ],
    spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
    radii: { sm: 12, md: 18, lg: 24, xl: 28, pill: 999 },
    touchTargetMinPx: 44,
};

export function getMoodMeta(value) {
    return joyTokens.moods.find((m) => m.value === value) || null;
}
