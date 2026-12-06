export default function EmptyState({ icon = null, title, description, action = null }) {
    return (
        <div className="joy-empty">
            {icon && (
                <div style={{ display: "inline-flex", padding: 12, borderRadius: 999, background: "var(--accent-light)", color: "var(--accent)", marginBottom: 12 }}>
                    {icon}
                </div>
            )}
            <h3 className="joy-serif" style={{ fontSize: "1.25rem", fontWeight: 500, marginBottom: 6 }}>
                {title}
            </h3>
            {description && (
                <p style={{ color: "var(--text-muted)", fontSize: 14, maxWidth: 380, margin: "0 auto 18px auto", lineHeight: 1.55 }}>
                    {description}
                </p>
            )}
            {action}
        </div>
    );
}
