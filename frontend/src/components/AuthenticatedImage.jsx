import { useEffect, useState } from "react";
import { fetchMediaBlobUrl } from "../api";

export default function AuthenticatedImage({ mediaId, alt = "Journal attachment", className = "", style = {} }) {
    const [src, setSrc] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;
        let objectUrl = null;
        setFailed(false);

        fetchMediaBlobUrl(mediaId)
            .then((url) => {
                objectUrl = url;
                if (active) setSrc(url);
                else URL.revokeObjectURL(url);
            })
            .catch(() => {
                if (active) setFailed(true);
            });

        return () => {
            active = false;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [mediaId]);

    if (failed) {
        return (
            <div
                style={{
                    padding: "16px",
                    borderRadius: 10,
                    background: "var(--hover-fill)",
                    color: "var(--text-muted)",
                    fontSize: 12,
                    ...style,
                }}
                className={className}
            >
                Unable to load image
            </div>
        );
    }

    if (!src) {
        return (
            <div
                style={{
                    height: 120,
                    borderRadius: 10,
                    background: "var(--hover-fill)",
                    ...style,
                }}
                className={className}
            />
        );
    }

    return <img src={src} alt={alt} className={className} style={style} />;
}
