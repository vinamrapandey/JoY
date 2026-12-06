import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    deleteJournalChatSession,
    getJournalChatMessages,
    listJournalChatSessions,
    semanticSearchEntries,
    sendJournalChatMessage,
} from "../api";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import { BookOpen, Lock, MessageCircle, Plus, Search, Send, Trash2 } from "lucide-react";

const stripHtml = (html = "") => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const SUGGESTED_QUESTIONS = [
    "What have I been worrying about lately?",
    "What patterns have appeared in my recent entries?",
    "What made me happy this month?",
    "What have I been postponing?",
];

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

    const submitQuestion = async (questionText) => {
        const text = questionText.trim();
        if (!text) return;
        setInput("");
        setSending(true);
        setError("");
        setMessages((prev) => [...prev, { id: `tmp-${Date.now()}`, role: "user", content: text }]);
        try {
            const res = await sendJournalChatMessage(text, activeSessionId);
            setActiveSessionId(res.session.id);
            setCitedEntries(res.cited_entries || []);
            setSessions((prev) => [res.session, ...prev.filter((s) => s.id !== res.session.id)]);
            const refreshed = await getJournalChatMessages(res.session.id);
            setMessages(refreshed);
        } catch (err) {
            setError(err.response?.data?.detail || "Chat failed. Check your AI key in Settings → AI Keys.");
        } finally {
            setSending(false);
        }
    };

    const handleSend = (e) => {
        e.preventDefault();
        submitQuestion(input);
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
        <div className="joy-page joy-page--wide" style={{ maxWidth: 960 }}>
            <PageHeader
                title="Ask Your Journal"
                subtitle="A quiet conversation grounded only in entries where you opted into AI reflection."
                action={
                    <div style={{ display: "flex", gap: 8 }}>
                        <button
                            type="button"
                            onClick={() => setTab("chat")}
                            className={`joy-pill ${tab === "chat" ? "is-active" : ""}`}
                        >
                            <MessageCircle size={14} /> Reflect
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab("search")}
                            className={`joy-pill ${tab === "search" ? "is-active" : ""}`}
                        >
                            <Search size={14} /> Search
                        </button>
                    </div>
                }
            />

            {error && (
                <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626", padding: 12, borderRadius: 12, marginBottom: 16, fontSize: 13 }}>
                    {error}
                </div>
            )}

            {tab === "chat" ? (
                <div className="joy-chat-layout">
                    <div className="joy-card" style={{ padding: 14 }}>
                        <button
                            type="button"
                            onClick={() => {
                                setActiveSessionId(null);
                                setMessages([]);
                                setCitedEntries([]);
                            }}
                            className="joy-btn joy-btn--soft"
                            style={{ width: "100%", marginBottom: sessions.length ? 12 : 0 }}
                        >
                            <Plus size={15} /> New Conversation
                        </button>

                        {sessions.length > 0 && (
                            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                {sessions.map((s) => (
                                    <div
                                        key={s.id}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            padding: "6px 10px",
                                            borderRadius: 10,
                                            background: activeSessionId === s.id ? "var(--hover-fill)" : "transparent",
                                            fontSize: 13,
                                        }}
                                    >
                                        <button
                                            type="button"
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
                                                color: "var(--text-primary)",
                                                fontWeight: activeSessionId === s.id ? 600 : 400,
                                            }}
                                        >
                                            {s.title}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteSession(s.id)}
                                            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: 4 }}
                                            aria-label="Delete conversation"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="joy-card" style={{ minHeight: 420, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14, marginBottom: 18 }}>
                            {messages.length === 0 ? (
                                <div style={{ padding: "12px 4px" }}>
                                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}>
                                        <Lock size={13} /> Strictly private · Entries without AI consent stay invisible
                                    </div>
                                    <h3 className="joy-serif" style={{ fontSize: "1.35rem", fontWeight: 500, marginBottom: 8 }}>
                                        Explore patterns across your own words
                                    </h3>
                                    <p style={{ fontSize: 14, color: "var(--text-secondary)", marginBottom: 16 }}>
                                        Try asking a gentle question to surface recurring themes or moments:
                                    </p>
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8 }}>
                                        {SUGGESTED_QUESTIONS.map((q) => (
                                            <button
                                                key={q}
                                                type="button"
                                                onClick={() => submitQuestion(q)}
                                                style={{
                                                    textAlign: "left",
                                                    padding: "12px 14px",
                                                    borderRadius: 12,
                                                    border: "1px solid var(--border)",
                                                    background: "var(--bg)",
                                                    fontSize: 13,
                                                    color: "var(--text-primary)",
                                                    cursor: "pointer",
                                                    lineHeight: 1.4,
                                                }}
                                            >
                                                {q}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                messages.map((m) => (
                                    <div
                                        key={m.id}
                                        style={{
                                            alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                                            maxWidth: m.role === "user" ? "82%" : "96%",
                                            padding: m.role === "user" ? "11px 16px" : "12px 14px",
                                            borderRadius: m.role === "user" ? "18px 18px 4px 18px" : 14,
                                            background: m.role === "user" ? "var(--accent)" : "var(--bg)",
                                            color: m.role === "user" ? "#fff" : "var(--text-primary)",
                                            fontSize: 15,
                                            lineHeight: 1.65,
                                            whiteSpace: "pre-wrap",
                                        }}
                                    >
                                        {m.content}
                                    </div>
                                ))
                            )}
                            {sending && (
                                <div style={{ fontSize: 13, color: "var(--text-muted)", fontStyle: "italic" }}>
                                    Reflecting on your entries...
                                </div>
                            )}
                        </div>

                        {citedEntries.length > 0 && (
                            <div style={{ marginBottom: 14, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                                <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>Sources:</span>
                                {citedEntries.map((e) => (
                                    <Link key={e.id} to={`/entry/${e.id}`} className="joy-pill" style={{ minHeight: 32, fontSize: 12 }}>
                                        <BookOpen size={12} /> {e.title || e.entry_date}
                                    </Link>
                                ))}
                            </div>
                        )}

                        <form onSubmit={handleSend} style={{ display: "flex", gap: 8 }}>
                            <input
                                type="text"
                                className="joy-input"
                                placeholder="Ask about your reflections..."
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                            />
                            <button type="submit" disabled={sending} className="joy-btn joy-btn--primary" aria-label="Send message">
                                <Send size={16} />
                            </button>
                        </form>
                    </div>
                </div>
            ) : (
                <div>
                    <form onSubmit={handleSearch} style={{ display: "flex", gap: 10, marginBottom: 20 }}>
                        <input
                            type="text"
                            className="joy-input"
                            placeholder="Search consenting entries by meaning, emotion, or topic..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            style={{ background: "#ffffff" }}
                        />
                        <button type="submit" disabled={searching} className="joy-btn joy-btn--primary">
                            {searching ? "Searching..." : "Search"}
                        </button>
                    </form>

                    {searchResults ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            {searchResults.excluded_private_count > 0 && (
                                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                                    {searchResults.excluded_private_count} private entries without AI consent were excluded.
                                </div>
                            )}
                            {searchResults.results.length === 0 ? (
                                <EmptyState
                                    icon={<Search size={22} />}
                                    title="No matching entries"
                                    description="Try another phrase or verify that AI consent is enabled on the entries you want searchable."
                                />
                            ) : (
                                searchResults.results.map(({ entry, score }) => (
                                    <Link key={entry.id} to={`/entry/${entry.id}`} className="joy-card" style={{ color: "inherit", padding: 18 }}>
                                        <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 4 }}>
                                            {entry.entry_date} · relevance {(score * 100).toFixed(0)}%
                                        </div>
                                        <h3 className="joy-serif" style={{ fontSize: "1.2rem", fontWeight: 500, marginBottom: 4 }}>
                                            {entry.title || "Untitled Reflection"}
                                        </h3>
                                        <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.55 }}>
                                            {stripHtml(entry.content).slice(0, 200)}
                                        </p>
                                    </Link>
                                ))
                            )}
                        </div>
                    ) : (
                        <EmptyState
                            icon={<Search size={22} />}
                            title="Search by feeling or theme"
                            description="Semantic search looks across entries where you granted AI consent."
                        />
                    )}
                </div>
            )}
        </div>
    );
}
