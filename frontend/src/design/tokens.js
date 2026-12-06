/**
 * JoY Journal Design System Tokens
 * Canonical cross-platform palette, typography, spacing, and mood tokens
 * designed for mobile-first Web and consistent reuse in iOS & Android apps.
 */
export const joyTokens = {
    colors: {
        bgCanvas: "#F7F5F0",
        bgSurface: "#FFFFFF",
        bgMuted: "#EFECE6",
        border: "#E6E1D8",
        borderSubtle: "#EDE9E1",
        accent: "#8B4A7E",
        accentPressed: "#723966",
        accentSoft: "rgba(139, 74, 126, 0.10)",
        textPrimary: "#1C1917",
        textSecondary: "#57534E",
        textMuted: "#78716C",
        danger: "#DC2626",
        dangerSoft: "#FEF2F2",
        success: "#059669",
        successSoft: "#ECFDF5",
        warning: "#B45309",
        warningSoft: "#FFFBEB",
    },
    fonts: {
        serif: "'Newsreader', Georgia, 'Times New Roman', serif",
        sans: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    },
    moods: [
        { value: "calm", label: "Calm", emoji: "😌", bg: "#EEF6F3", text: "#1F6E58" },
        { value: "grateful", label: "Grateful", emoji: "🙏", bg: "#FEF5E7", text: "#9A5B13" },
        { value: "hopeful", label: "Hopeful", emoji: "🌱", bg: "#EEF2FF", text: "#4338CA" },
        { value: "energized", label: "Energized", emoji: "⚡", bg: "#ECFDF5", text: "#047857" },
        { value: "tired", label: "Tired", emoji: "😴", bg: "#F3F4F6", text: "#4B5563" },
        { value: "anxious", label: "Anxious", emoji: "😰", bg: "#FFF7ED", text: "#C2410C" },
        { value: "overwhelmed", label: "Overwhelmed", emoji: "😵", bg: "#FEF2F2", text: "#B91C1C" },
        { value: "sad", label: "Sad", emoji: "😔", bg: "#EFF6FF", text: "#1D4ED8" },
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
    radii: { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 },
    touchTargetMinPx: 44,
};

export function getMoodMeta(value) {
    return joyTokens.moods.find((m) => m.value === value) || null;
}
