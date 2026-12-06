export default function LoadingSkeleton({ rows = 3 }) {
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {Array.from({ length: rows }).map((_, idx) => (
                <div key={idx} className="joy-skeleton" style={{ height: idx === 0 ? 88 : 112 }} />
            ))}
        </div>
    );
}
