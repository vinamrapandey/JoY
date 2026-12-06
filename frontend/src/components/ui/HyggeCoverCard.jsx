import hyggeCover from "../../assets/hygge-cover.jpg";

export default function HyggeCoverCard({
    title = "JoY",
    overlayText = "Let your thoughts cozy up on the pages of your journal",
    footerLabel = "Introduction",
    footerRight = "Today",
    ctaLabel = "Start Journaling",
    onAction,
    children = null,
}) {
    return (
        <div
            style={{
                minHeight: "100dvh",
                width: "100%",
                background: "var(--bg)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "20px 16px",
            }}
        >
            <div className="hygge-layered-wrap" style={{ width: "100%", maxWidth: 380 }}>
                <div
                    style={{
                        background: "#FFFFFF",
                        borderRadius: 32,
                        border: "1px solid var(--border)",
                        padding: "24px 20px 22px",
                        boxShadow: "var(--shadow-md)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 18,
                    }}
                >
                    <h1
                        style={{
                            fontSize: "2.5rem",
                            fontWeight: 400,
                            letterSpacing: "-0.03em",
                            color: "var(--text-primary)",
                            lineHeight: 1.05,
                            paddingLeft: 4,
                        }}
                    >
                        {title}
                    </h1>

                    {/* Cozy Hero Photo Card */}
                    <div
                        style={{
                            position: "relative",
                            borderRadius: 24,
                            overflow: "hidden",
                            aspectRatio: "4 / 4.6",
                            background: "#EAE0D0",
                        }}
                    >
                        <img
                            src={hyggeCover}
                            alt="Cozy journal and warm drink"
                            style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                                display: "block",
                            }}
                        />
                        <div
                            style={{
                                position: "absolute",
                                inset: 0,
                                background:
                                    "linear-gradient(180deg, rgba(28,22,18,0.48) 0%, rgba(28,22,18,0.06) 48%, rgba(28,22,18,0.52) 100%)",
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "space-between",
                                padding: 18,
                            }}
                        >
                            <p
                                style={{
                                    color: "#FFFFFF",
                                    fontSize: "1.12rem",
                                    fontWeight: 400,
                                    lineHeight: 1.38,
                                    maxWidth: 230,
                                    textShadow: "0 1px 6px rgba(0,0,0,0.25)",
                                }}
                            >
                                {overlayText}
                            </p>

                            <div>
                                <div
                                    style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        fontSize: 11,
                                        fontWeight: 500,
                                        color: "rgba(255,255,255,0.92)",
                                        marginBottom: 7,
                                    }}
                                >
                                    <span>{footerLabel}</span>
                                    <span>{footerRight}</span>
                                </div>
                                <div
                                    style={{
                                        height: 5,
                                        borderRadius: 999,
                                        background: "rgba(255,255,255,0.32)",
                                        overflow: "hidden",
                                    }}
                                >
                                    <div
                                        style={{
                                            width: "66%",
                                            height: "100%",
                                            borderRadius: 999,
                                            background: "#E2BE84",
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {children}

                    {onAction && (
                        <button
                            type="button"
                            onClick={onAction}
                            className="joy-btn joy-btn--hygge"
                            style={{
                                width: "100%",
                                minHeight: 50,
                                fontSize: 15,
                                fontWeight: 500,
                            }}
                        >
                            {ctaLabel}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
