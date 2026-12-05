import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { confirmScanEntry, extractScanEntry } from "../api";
import AuthenticatedImage from "../components/AuthenticatedImage";
import RichTextEditor from "../components/RichTextEditor";
import { AlertTriangle, Camera, CheckCircle2 } from "lucide-react";

const MOODS = ["calm", "grateful", "hopeful", "energized", "tired", "anxious", "overwhelmed", "sad"];

export default function ScanJournalPage() {
    const navigate = useNavigate();
    const [languageHint, setLanguageHint] = useState("auto");
    const [allowAi, setAllowAi] = useState(false);
    const [extracting, setExtracting] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [error, setError] = useState("");

    const [scannedEntry, setScannedEntry] = useState(null);
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [mood, setMood] = useState("calm");
    const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));

    const handleUpload = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        setExtracting(true);
        setError("");
        try {
            const entry = await extractScanEntry(file, languageHint, allowAi);
            setScannedEntry(entry);
            setTitle(entry.title || "");
            setContent(entry.content || "");
            setEntryDate(entry.entry_date || new Date().toISOString().slice(0, 10));
        } catch (err) {
            setError(err.response?.data?.detail || "Could not process scan image.");
        } finally {
            setExtracting(false);
        }
    };

    const handleConfirm = async (e) => {
        e.preventDefault();
        if (!scannedEntry) return;
        setConfirming(true);
        setError("");
        try {
            const saved = await confirmScanEntry(scannedEntry.id, {
                entry_date: entryDate,
                title,
                content,
                mood,
                allow_ai_processing: allowAi,
            });
            navigate(`/entry/${saved.id}`);
        } catch (err) {
            setError(err.response?.data?.detail || "Could not save scanned entry.");
        } finally {
            setConfirming(false);
        }
    };

    const scanAttachment = scannedEntry?.attachments?.[0];

    return (
        <div style={{ maxWidth: 1080, margin: "0 auto", paddingBottom: 60 }}>
            <div className="page-header" style={{ marginBottom: 18 }}>
                <div>
                    <h1 className="page-header-title">Scan Paper Journal</h1>
                    <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 4 }}>
                        Photograph a handwritten page, review & correct the extracted text side-by-side, and keep the original photo forever.
                    </p>
                </div>
            </div>

            {!scannedEntry ? (
                <div
                    style={{
                        background: "#fff",
                        border: "1px solid var(--border)",
                        borderRadius: 16,
                        padding: 32,
                        maxWidth: 620,
                    }}
                >
                    <div style={{ marginBottom: 16 }}>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "var(--text-muted)", marginBottom: 6 }}>
                            Handwriting Language Hint
                        </label>
                        <select
                            value={languageHint}
                            onChange={(e) => setLanguageHint(e.target.value)}
                            style={{ width: "100%", padding: "9px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "#fff" }}
                        >
                            <option value="auto">Auto-detect</option>
                            <option value="English">English</option>
                            <option value="Hindi">Hindi / Devanagari</option>
                            <option value="Mixed English + Hindi">Mixed English + Hindi</option>
                        </select>
                    </div>

                    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-secondary)", marginBottom: 20, cursor: "pointer" }}>
                        <input type="checkbox" checked={allowAi} onChange={(e) => setAllowAi(e.target.checked)} />
                        Allow optional AI follow-up questions & semantic search on this scanned entry
                    </label>

                    <label
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 10,
                            padding: "12px 22px",
                            borderRadius: 12,
                            background: "var(--accent)",
                            color: "#fff",
                            fontWeight: 600,
                            fontSize: 14,
                            cursor: "pointer",
                        }}
                    >
                        <Camera size={18} />
                        {extracting ? "Extracting handwriting..." : "Capture or Upload Journal Page"}
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            capture="environment"
                            onChange={handleUpload}
                            disabled={extracting}
                            style={{ display: "none" }}
                        />
                    </label>

                    <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 12 }}>
                        Uses your Gemini or OpenAI key from Settings → AI Keys (BYOK) for Vision OCR. EXIF GPS data is stripped automatically.
                    </p>
                    {error && <div style={{ color: "#DC2626", marginTop: 12, fontSize: 13 }}>{error}</div>}
                </div>
            ) : (
                <form onSubmit={handleConfirm}>
                    {scannedEntry.ocr_unclear_notes?.length > 0 && (
                        <div
                            style={{
                                background: "#FFFBEB",
                                border: "1px solid #FDE68A",
                                color: "#92400E",
                                borderRadius: 12,
                                padding: 14,
                                marginBottom: 16,
                                fontSize: 13,
                            }}
                        >
                            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, marginBottom: 4 }}>
                                <AlertTriangle size={15} /> Review Notes ({scannedEntry.ocr_status})
                            </div>
                            <ul style={{ paddingLeft: 18 }}>
                                {scannedEntry.ocr_unclear_notes.map((n, i) => (
                                    <li key={i}>{n}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1.25fr", gap: 20, alignItems: "start" }}>
                        <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: 14, padding: 16 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", marginBottom: 10 }}>
                                Original Preserved Scan
                            </div>
                            {scanAttachment && (
                                <AuthenticatedImage
                                    mediaId={scanAttachment.id}
                                    alt="Original handwritten journal page"
                                    style={{ width: "100%", borderRadius: 10, objectFit: "contain", maxHeight: 560 }}
                                />
                            )}
                        </div>

                        <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: 14, padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                <input
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="Entry title"
                                    style={{ flex: 1, padding: "9px 12px", borderRadius: 8, border: "1px solid var(--border)", fontWeight: 600 }}
                                />
                                <input
                                    type="date"
                                    value={entryDate}
                                    onChange={(e) => setEntryDate(e.target.value)}
                                    style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)" }}
                                />
                                <select
                                    value={mood}
                                    onChange={(e) => setMood(e.target.value)}
                                    style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "#fff", textTransform: "capitalize" }}
                                >
                                    {MOODS.map((m) => (
                                        <option key={m} value={m}>
                                            {m}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <RichTextEditor
                                content={content}
                                onChange={setContent}
                                placeholder="Review or type the transcription from your handwritten page..."
                            />

                            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-secondary)", cursor: "pointer" }}>
                                <input type="checkbox" checked={allowAi} onChange={(e) => setAllowAi(e.target.checked)} />
                                Allow optional AI follow-up questions after saving
                            </label>

                            {error && <div style={{ color: "#DC2626", fontSize: 13 }}>{error}</div>}

                            <div style={{ display: "flex", justifyContent: "flex-end" }}>
                                <button
                                    type="submit"
                                    disabled={confirming}
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 8,
                                        padding: "11px 22px",
                                        borderRadius: 10,
                                        border: "none",
                                        background: "var(--accent)",
                                        color: "#fff",
                                        fontWeight: 600,
                                        cursor: "pointer",
                                    }}
                                >
                                    <CheckCircle2 size={16} /> {confirming ? "Saving..." : "Confirm & Save Entry"}
                                </button>
                            </div>
                        </div>
                    </div>
                </form>
            )}
        </div>
    );
}
