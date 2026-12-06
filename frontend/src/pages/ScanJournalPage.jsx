import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { confirmScanEntry, extractScanEntry } from "../api";
import AuthenticatedImage from "../components/AuthenticatedImage";
import RichTextEditor from "../components/RichTextEditor";
import MoodSelector from "../components/ui/MoodSelector";
import PageHeader from "../components/ui/PageHeader";
import { AlertTriangle, Camera, CheckCircle2 } from "lucide-react";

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
        <div className="joy-page joy-page--wide">
            <PageHeader
                title="Scan Paper Journal"
                subtitle="Bring handwritten notebook pages into JoY while keeping your original photograph preserved."
            />

            {!scannedEntry ? (
                <div className="joy-card" style={{ maxWidth: 580, display: "flex", flexDirection: "column", gap: 18 }}>
                    <div>
                        <label className="joy-label">Handwriting Language Hint</label>
                        <select className="joy-select" value={languageHint} onChange={(e) => setLanguageHint(e.target.value)}>
                            <option value="auto">Auto-detect</option>
                            <option value="English">English</option>
                            <option value="Hindi">Hindi / Devanagari</option>
                            <option value="Mixed English + Hindi">Mixed English + Hindi</option>
                        </select>
                    </div>

                    <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--text-secondary)", cursor: "pointer" }}>
                        <input
                            type="checkbox"
                            checked={allowAi}
                            onChange={(e) => setAllowAi(e.target.checked)}
                            style={{ width: 16, height: 16, accentColor: "var(--accent)" }}
                        />
                        Allow optional AI follow-up questions & semantic search on this entry
                    </label>

                    <label className="joy-btn joy-btn--primary" style={{ alignSelf: "flex-start" }}>
                        <Camera size={18} />
                        {extracting ? "Reading handwriting..." : "Capture or Upload Page"}
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            capture="environment"
                            onChange={handleUpload}
                            disabled={extracting}
                            style={{ display: "none" }}
                        />
                    </label>

                    <p style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5 }}>
                        Uses your Gemini or OpenAI key from Settings → AI Keys (BYOK) for handwriting extraction. EXIF location data is stripped automatically.
                    </p>
                    {error && <div style={{ color: "#DC2626", fontSize: 13 }}>{error}</div>}
                </div>
            ) : (
                <form onSubmit={handleConfirm}>
                    {scannedEntry.ocr_unclear_notes?.length > 0 && (
                        <div
                            style={{
                                background: "#FFFBEB",
                                border: "1px solid #FDE68A",
                                color: "#92400E",
                                borderRadius: 14,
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

                    <div className="joy-scan-layout">
                        <div className="joy-card" style={{ padding: 16 }}>
                            <div className="joy-label">Original Preserved Scan</div>
                            {scanAttachment && (
                                <AuthenticatedImage
                                    mediaId={scanAttachment.id}
                                    alt="Original handwritten journal page"
                                    style={{ width: "100%", borderRadius: 12, objectFit: "contain", maxHeight: 540 }}
                                />
                            )}
                        </div>

                        <div className="joy-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                <input
                                    type="text"
                                    className="joy-input joy-serif"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="Entry title"
                                    style={{ flex: "1 1 200px", fontWeight: 600 }}
                                />
                                <input
                                    type="date"
                                    className="joy-input"
                                    value={entryDate}
                                    onChange={(e) => setEntryDate(e.target.value)}
                                    style={{ width: "auto" }}
                                />
                            </div>

                            <div>
                                <label className="joy-label">Mood</label>
                                <MoodSelector value={mood} onChange={setMood} />
                            </div>

                            <div>
                                <label className="joy-label">Extracted Text (Edit freely)</label>
                                <div style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "10px 14px", background: "var(--bg-secondary)" }}>
                                    <RichTextEditor
                                        content={content}
                                        onChange={setContent}
                                        placeholder="Review or type the transcription from your handwritten page..."
                                        minimal
                                    />
                                </div>
                            </div>

                            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-secondary)", cursor: "pointer" }}>
                                <input
                                    type="checkbox"
                                    checked={allowAi}
                                    onChange={(e) => setAllowAi(e.target.checked)}
                                    style={{ width: 16, height: 16, accentColor: "var(--accent)" }}
                                />
                                Allow optional AI follow-up questions after saving
                            </label>

                            {error && <div style={{ color: "#DC2626", fontSize: 13 }}>{error}</div>}

                            <div style={{ display: "flex", justifyContent: "flex-end" }}>
                                <button type="submit" disabled={confirming} className="joy-btn joy-btn--primary">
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
