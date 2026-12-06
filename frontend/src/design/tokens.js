/**
 * JoY Journal Design System Tokens
 * Canonical cross-platform palette, spacing, radii, and typography
 * designed for Web (mobile-first) and consistent reuse in iOS & Android apps.
 */
export const joyTokens = {
    colors: {
        bgCanvas: "#F7F5F0",
        bgSurface: "#FFFFFF",
        bgMuted: "#EFECE6",
        border: "#E6E1D8",
        accent: "#8B4A7E",
        accentPressed: "#723966",
        accentSoft: "rgba(139, 74, 126, 0.10)",
        textPrimary: "#1C1917",
        textSecondary: "#57534E",
        textMuted: "#78716C",
        danger: "#DC2626",
        dangerSoft: "#FEF2F2",
        success: "#059669",
        warning: "#B45309",
        warningSoft: "#FFFBEB",
    },
    moodColors: {
        calm: { bg: "#EEF6F3", text: "#1F6E58" },
        grateful: { bg: "#FEF5E7", text: "#9A5B13" },
        hopeful: { bg: "#EEF2FF", text: "#4338CA" },
        energized: { bg: "#ECFDF5", text: "#047857" },
        tired: { bg: "#F3F4F6", text: "#4B5563" },
        anxious: { bg: "#FFF7ED", text: "#C2410C" },
        overwhelmed: { bg: "#FEF2F2", text: "#B91C1C" },
        sad: { bg: "#EFF6FF", text: "#1D4ED8" },
    },
    spacing: {
        xs: 4,
        sm: 8,
        md: 12,
        lg: 16,
        xl: 24,
        xxl: 32,
    },
    radii: {
        sm: 10,
        md: 14,
        lg: 18,
        pill: 999,
    },
    touchTargetMinPx: 44,
};
