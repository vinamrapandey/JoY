import { HyggeCozyIllustration } from "./HyggeIllustration";

export default function EmptyState({ icon = null, title, description, action = null }) {
    return (
        <div className="hygge-layered-wrap">
            <div className="joy-empty" style={{ borderStyle: "solid", borderRadius: 24 }}>
                <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}>
                    {icon ? (
                        <div
                            style={{
                                display: "inline-flex",
                                padding: 14,
                                borderRadius: 999,
                                background: "var(--oat-pill)",
                                border: "1px solid var(--border)",
                                color: "var(--accent-hover)",
                            }}
                        >
                            {icon}
                        </div>
                    ) : (
                        <HyggeCozyIllustration />
                    )}
                </div>
                <h3 style={{ fontSize: "1.2rem", fontWeight: 600, marginBottom: 6, color: "var(--text-primary)" }}>
                    {title}
                </h3>
                {description && (
                    <p style={{ color: "var(--text-muted)", fontSize: 14, maxWidth: 380, margin: "0 auto 18px auto", lineHeight: 1.55 }}>
                        {description}
                    </p>
                )}
                {action}
            </div>
        </div>
    );
}
