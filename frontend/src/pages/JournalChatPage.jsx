import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    deleteJournalChatSession,
    getJournalChatMessages,
    listJournalChatSessions,
    semanticSearchEntries,
    sendJournalChatMessage,
} from "../api";
import { MessageCircle, Search, Send, Trash2 } from "lucide-react";

const stripHtml = (html = "") => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

export default function JournalChatPage() {
    const [tab, setTab] = useState("chat");
    const [sessions, setSessions] = useState([]);
    const [activeSessionId, setActiveSessionId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [citedEntries, setCitedEntries] = useState([]);
    const [input, setInput] = useState("");
    const [sending, setSending] = useState(false);

    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState(null);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        listJournalChatSessions().then(setSessions).catch(() => {});
    }, []);

    const selectSession = async (id) => {
        setActiveSessionId(id);
        setCitedEntries([]);
        try {
            const msgs = await getJournalChatMessages(id);
            setMessages(msgs);
        } catch {
            setMessages([]);
        }
    };

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim()) return;
        const text = input.trim();
        setInput("");
        setSending(true);
        setError("");
        setMessages((prev) => [...prev, { id: `tmp-${Date.now()}`, role: "user", content: text }]);
        try {
            const res = await sendJournalChatMessage(text, activeSessionId);
            setActiveSessionId(res.session.id);
            setCitedEntries(res.cited_entries || []);
            setSessions((prev) => {
                const without = prev.filter((s) => s.id !== res.session.id);
                return [res.session, ...without];
            });
            const refreshed = await getJournalChatMessages(res.session.id);
            setMessages(refreshed);
        } catch (err) {
            setError(err.response?.data?.detail || "Chat failed. Check your AI key in Settings -> AI Keys (BYOK).");
        } finally {
            setSending(false);
        }
    };

    const handleDeleteSession = async (id) => {
        await deleteJournalChatSession(id);
        setSessions((prev) => prev.filter((s) => s.id !== id));
        if (activeSessionId === id) {
            setActiveSessionId(null);
            setMessages([]);
            setCitedEntries([]);
        }
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!searchQuery.trim()) return;
        setSearching(true);
        setError("");
        try {
            const res = await semanticSearchEntries(searchQuery.trim());
            setSearchResults(res);
        } catch (err) {
            setError(err.response?.data?.detail || "Search failed.");
        } finally {
            setSearching(false);
        }
    };

    return (
        <div style={{ maxWidth: 960, margin: "0 auto", paddingBottom: 60 }}>
            <div className="page-header" style={{ marginBottom: 16 }}>
                <div>
                    <h1 className="page-header-title">Ask & Search Your Journal</h1>
                    <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 4 }}>
                        Only entries where you opted into AI processing are searchable or visible to chat.
                    </p>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                    <button
                        onClick={() => setTab("chat")}
                        style={{
                            padding: "8px 14px",
                            borderRadius: 10,
                            border: "1px solid var(--border)",
                            background: tab === "chat" ? "var(--accent)" : "#fff",
                            color: tab === "chat" ? "#fff" : "var(--text-primary)",
                            fontSize: 13,
                            fontWeight: 600,
                            cursor: "pointer",
                        }}
                    >
                        <MessageCircle size={14} style={{ display: "inline", marginRight: 6 }} /> Chat
                    </button>
                    <button
                        onClick={() => setTab("search")}
                        style={{
                            padding: "8px 14px",
                            borderRadius: 10,
                            border: "1px solid var(--border)",
                            background: tab === "search" ? "var(--accent)" : "#fff",
                            color: tab === "search" ? "#fff" : "var(--text-primary)",
                            fontSize: 13,
                            fontWeight: 600,
                            cursor: "pointer",
                        }}
                    >
                        <Search size={14} style={{ display: "inline", marginRight: 6 }} /> Semantic Search
                    </button>
                </div>
            </div>

            {error && (
                <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626", padding: 12, borderRadius: 10, marginBottom: 16, fontSize: 13 }}>
                    {error}
                </div>
            )}

            {tab === "chat" ? (
                <div style={{ display: "grid", gridTemplateColumns: "240px 1fr", gap: 16, alignItems: "start" }}>
                    <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: 14, padding: 14 }}>
                        <button
                            onClick={() => {
                                setActiveSessionId(null);
                                setMessages([]);
                                setCitedEntries([]);
                            }}
                            style={{
                                width: "100%",
                                padding: "9px 12px",
                                borderRadius: 10,
                                border: "1px solid var(--accent)",
                                background: "var(--accent-light)",
                                color: "var(--accent)",
                                fontWeight: 600,
                                fontSize: 13,
                                cursor: "pointer",
                                marginBottom: 12,
                            }}
                        >
                            + New Reflection Chat
                        </button>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            {sessions.map((s) => (
                                <div
                                    key={s.id}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        padding: "8px 10px",
                                        borderRadius: 8,
                                        background: activeSessionId === s.id ? "var(--hover-fill)" : "transparent",
                                        fontSize: 13,
                                    }}
                                >
                                    <button
                                        onClick={() => selectSession(s.id)}
                                        style={{
                                            background: "none",
                                            border: "none",
                                            textAlign: "left",
                                            cursor: "pointer",
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                            whiteSpace: "nowrap",
                                            flex: 1,
                                        }}
                                    >
                                        {s.title}
                                    </button>
                                    <button
                                        onClick={() => handleDeleteSession(s.id)}
                                        style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: 16, padding: 20, minHeight: 420, display: "flex", flexDirection: "column" }}>
                        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 }}>
                            {messages.length === 0 ? (
                                <div style={{ color: "var(--text-muted)", fontSize: 14, padding: 20 }}>
                                    Ask something like “What patterns kept coming up when I felt overwhelmed?” or “What brought me calm recently?”
                                </div>
                            ) : (
                                messages.map((m) => (
                                    <div
                                        key={m.id}
                                        style={{
                                            alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                                            maxWidth: "82%",
                                            padding: "12px 16px",
                                            borderRadius: 14,
                                            background: m.role === "user" ? "var(--accent)" : "var(--hover-fill)",
                                            color: m.role === "user" ? "#fff" : "var(--text-primary)",
                                            fontSize: 14,
                                            lineHeight: 1.55,
                                            whiteSpace: "pre-wrap",
                                        }}
                                    >
                                        {m.content}
                                    </div>
                                ))
                            )}
                        </div>

                        {citedEntries.length > 0 && (
                            <div style={{ marginBottom: 14, padding: 12, borderRadius: 10, background: "var(--hover-fill)", fontSize: 12 }}>
                                <strong>Referenced entries:</strong>{" "}
                                {citedEntries.map((e, idx) => (
                                    <span key={e.id}>
                                        {idx > 0 && " • "}
                                        <Link to={`/entry/${e.id}`}>{e.title || e.entry_date}</Link>
                                    </span>
                                ))}
                            </div>
                        )}

                        <form onSubmit={handleSend} style={{ display: "flex", gap: 10 }}>
                            <input
                                type="text"
                                placeholder="Ask a question about your consenting entries..."
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                style={{ flex: 1, padding: "11px 14px", borderRadius: 10, border: "1px solid var(--border)", fontSize: 14 }}
                            />
                            <button
                                type="submit"
                                disabled={sending}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 6,
                                    padding: "10px 18px",
                                    borderRadius: 10,
                                    border: "none",
                                    background: "var(--accent)",
                                    color: "#fff",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                }}
                            >
                                <Send size={15} /> {sending ? "..." : "Send"}
                            </button>
                        </form>
                    </div>
                </div>
            ) : (
                <div>
                    <form onSubmit={handleSearch} style={{ display: "flex", gap: 10, marginBottom: 20 }}>
                        <input
                            type="text"
                            placeholder="Search by meaning, feeling, or topic..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            style={{ flex: 1, padding: "11px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "#fff", fontSize: 14 }}
                        />
                        <button
                            type="submit"
                            disabled={searching}
                            style={{ padding: "10px 20px", borderRadius: 10, border: "none", background: "var(--accent)", color: "#fff", fontWeight: 600, cursor: "pointer" }}
                        >
                            {searching ? "Searching..." : "Search"}
                        </button>
                    </form>

                    {searchResults && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            {searchResults.excluded_private_count > 0 && (
                                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                                    {searchResults.excluded_private_count} private entries without AI consent were excluded.
                                </div>
                            )}
                            {searchResults.results.length === 0 ? (
                                <div style={{ background: "#fff", padding: 24, borderRadius: 12, border: "1px solid var(--border)", color: "var(--text-muted)" }}>
                                    No matching consenting entries found.
                                </div>
                            ) : (
                                searchResults.results.map(({ entry, score }) => (
                                    <Link
                                        key={entry.id}
                                        to={`/entry/${entry.id}`}
                                        style={{ background: "#fff", padding: 18, borderRadius: 12, border: "1px solid var(--border)", color: "inherit" }}
                                    >
                                        <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 4 }}>
                                            {entry.entry_date} • relevance {(score * 100).toFixed(0)}%
                                        </div>
                                        <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>{entry.title || "Untitled Reflection"}</h3>
                                        <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>{stripHtml(entry.content).slice(0, 200)}</p>
                                    </Link>
                                ))
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
