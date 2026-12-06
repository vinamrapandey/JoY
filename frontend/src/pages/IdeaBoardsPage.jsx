import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    Background,
    Controls,
    Handle,
    Position,
    ReactFlow,
    addEdge,
    useEdgesState,
    useNodesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
    brainstormBoard,
    createBoard,
    createBoardCard,
    createBoardConnection,
    deleteBoard,
    deleteBoardCard,
    deleteBoardConnection,
    getBoard,
    listBoards,
    listEntries,
    updateBoardCard,
} from "../api";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import { BookOpen, LayoutGrid, Plus, Sparkles, Trash2, X } from "lucide-react";

const CARD_COLORS = ["#FFFFFF", "#FDF6EB", "#EEF5F0", "#EEF2FA", "#FCECEB"];

function IdeaCardNode({ data }) {
    return (
        <div
            style={{
                background: data.color || "#FFFFFF",
                border: "1px solid var(--border)",
                borderRadius: 18,
                padding: 14,
                width: 224,
                boxShadow: "0 6px 18px rgba(31, 26, 23, 0.06)",
            }}
        >
            <Handle type="target" position={Position.Top} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span
                    style={{
                        fontSize: 10,
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                        padding: "3px 9px",
                        borderRadius: 999,
                        background: "var(--accent-light)",
                        color: "var(--text-primary)",
                    }}
                >
                    {data.category || "general"}
                </span>
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        data.onDelete(data.id);
                    }}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}
                    title="Delete card"
                >
                    <Trash2 size={13} />
                </button>
            </div>
            <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4, color: "var(--text-primary)" }}>
                {data.title}
            </div>
            {data.content && (
                <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5, marginBottom: 6 }}>
                    {data.content}
                </div>
            )}
            {data.linked_entry_id && (
                <Link
                    to={`/entry/${data.linked_entry_id}`}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        fontSize: 11,
                        fontWeight: 600,
                        color: "var(--accent-hover)",
                    }}
                >
                    <BookOpen size={12} /> Linked Entry
                </Link>
            )}
            <Handle type="source" position={Position.Bottom} />
        </div>
    );
}

const nodeTypes = { ideaCard: IdeaCardNode };

export default function IdeaBoardsPage() {
    const [boards, setBoards] = useState([]);
    const [activeBoard, setActiveBoard] = useState(null);
    const [entries, setEntries] = useState([]);

    const [newBoardTitle, setNewBoardTitle] = useState("");
    const [showNewCardSheet, setShowNewCardSheet] = useState(false);
    const [showSparksSheet, setShowSparksSheet] = useState(false);

    const [cardForm, setCardForm] = useState({
        title: "",
        content: "",
        category: "idea",
        color: "#FFFFFF",
        linked_entry_id: "",
    });
    const [sparks, setSparks] = useState([]);
    const [brainstorming, setBrainstorming] = useState(false);
    const [error, setError] = useState("");

    const [nodes, setNodes, onNodesChange] = useNodesState([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);

    const handleDeleteCard = useCallback(
        async (cardId) => {
            if (!activeBoard) return;
            await deleteBoardCard(activeBoard.id, cardId);
            setNodes((prev) => prev.filter((n) => n.id !== cardId));
            setEdges((prev) => prev.filter((e) => e.source !== cardId && e.target !== cardId));
        },
        [activeBoard, setNodes, setEdges]
    );

    const syncBoardToFlow = useCallback(
        (board) => {
            setActiveBoard(board);
            setNodes(
                (board.cards || []).map((c) => ({
                    id: c.id,
                    type: "ideaCard",
                    position: { x: c.pos_x, y: c.pos_y },
                    data: { ...c, onDelete: handleDeleteCard },
                }))
            );
            setEdges(
                (board.connections || []).map((conn) => ({
                    id: conn.id,
                    source: conn.source_card_id,
                    target: conn.target_card_id,
                    label: conn.label || undefined,
                }))
            );
        },
        [handleDeleteCard, setNodes, setEdges]
    );

    useEffect(() => {
        listBoards()
            .then((list) => {
                setBoards(list);
                if (list.length > 0) {
                    return getBoard(list[0].id).then(syncBoardToFlow);
                }
                return null;
            })
            .catch(() => {});
        listEntries({ limit: 50 }).then(setEntries).catch(() => {});
    }, [syncBoardToFlow]);

    const handleSelectBoard = async (id) => {
        setSparks([]);
        const detail = await getBoard(id);
        syncBoardToFlow(detail);
    };

    const handleCreateBoard = async (e) => {
        e.preventDefault();
        if (!newBoardTitle.trim()) return;
        const created = await createBoard({ title: newBoardTitle.trim(), description: "" });
        setNewBoardTitle("");
        setBoards((prev) => [created, ...prev]);
        syncBoardToFlow(created);
    };

    const handleDeleteBoard = async (id) => {
        await deleteBoard(id);
        const remaining = boards.filter((b) => b.id !== id);
        setBoards(remaining);
        if (remaining.length > 0) {
            await handleSelectBoard(remaining[0].id);
        } else {
            setActiveBoard(null);
            setNodes([]);
            setEdges([]);
        }
    };

    const handleAddCard = async (e) => {
        e.preventDefault();
        if (!activeBoard || !cardForm.title.trim()) return;
        const offset = (nodes.length % 5) * 45;
        const created = await createBoardCard(activeBoard.id, {
            title: cardForm.title.trim(),
            content: cardForm.content,
            category: cardForm.category,
            color: cardForm.color,
            pos_x: 120 + offset,
            pos_y: 100 + offset,
            linked_entry_id: cardForm.linked_entry_id || null,
        });
        setCardForm({ title: "", content: "", category: "idea", color: "#FFFFFF", linked_entry_id: "" });
        setNodes((prev) => [
            ...prev,
            {
                id: created.id,
                type: "ideaCard",
                position: { x: created.pos_x, y: created.pos_y },
                data: { ...created, onDelete: handleDeleteCard },
            },
        ]);
        setShowNewCardSheet(false);
    };

    const handleNodeDragStop = async (_event, node) => {
        if (!activeBoard) return;
        await updateBoardCard(activeBoard.id, node.id, {
            pos_x: node.position.x,
            pos_y: node.position.y,
        });
    };

    const handleConnect = async (params) => {
        if (!activeBoard || !params.source || !params.target) return;
        const created = await createBoardConnection(activeBoard.id, {
            source_card_id: params.source,
            target_card_id: params.target,
        });
        setEdges((eds) =>
            addEdge({ id: created.id, source: created.source_card_id, target: created.target_card_id }, eds)
        );
    };

    const handleEdgeClick = async (_event, edge) => {
        if (!activeBoard) return;
        await deleteBoardConnection(activeBoard.id, edge.id);
        setEdges((prev) => prev.filter((e) => e.id !== edge.id));
    };

    const handleBrainstorm = async () => {
        if (!activeBoard) return;
        setShowSparksSheet(true);
        setBrainstorming(true);
        setError("");
        try {
            const res = await brainstormBoard(activeBoard.id, "");
            setSparks(res.sparks || []);
        } catch (err) {
            setError(err.response?.data?.detail || "Brainstorming requires an AI key in Settings.");
        } finally {
            setBrainstorming(false);
        }
    };

    const addSparkToBoard = async (spark) => {
        if (!activeBoard) return;
        const created = await createBoardCard(activeBoard.id, {
            title: spark.title,
            content: spark.content,
            category: spark.category || "spark",
            color: "#FDF6EB",
            pos_x: 160 + (nodes.length % 4) * 60,
            pos_y: 160 + (nodes.length % 3) * 60,
        });
        setNodes((prev) => [
            ...prev,
            {
                id: created.id,
                type: "ideaCard",
                position: { x: created.pos_x, y: created.pos_y },
                data: { ...created, onDelete: handleDeleteCard },
            },
        ]);
        setSparks((prev) => prev.filter((s) => s !== spark));
    };

    const flowMemo = useMemo(() => nodeTypes, []);

    return (
        <div className="joy-page joy-page--wide">
            <PageHeader
                title="Idea Boards"
                subtitle="A cozy, open canvas to sketch ideas, connect thoughts, and link back to your journal."
                action={
                    <form onSubmit={handleCreateBoard} style={{ display: "flex", gap: 8 }}>
                        <input
                            type="text"
                            className="joy-input"
                            placeholder="New board..."
                            value={newBoardTitle}
                            onChange={(e) => setNewBoardTitle(e.target.value)}
                            style={{ minWidth: 160, background: "#ffffff" }}
                        />
                        <button type="submit" className="joy-btn joy-btn--hygge" style={{ whiteSpace: "nowrap" }}>
                            <Plus size={15} /> New Board
                        </button>
                    </form>
                }
            />

            {boards.length > 0 && (
                <div className="joy-pill-row joy-pill-scroll" style={{ marginBottom: 16 }}>
                    {boards.map((b) => (
                        <div
                            key={b.id}
                            className={`joy-pill ${activeBoard?.id === b.id ? "is-active" : ""}`}
                            style={{ paddingRight: 10 }}
                        >
                            <button
                                type="button"
                                onClick={() => handleSelectBoard(b.id)}
                                style={{ background: "none", border: "none", cursor: "pointer", fontWeight: "inherit", color: "inherit" }}
                            >
                                {b.title}
                            </button>
                            <button
                                type="button"
                                onClick={() => handleDeleteBoard(b.id)}
                                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", fontSize: 15, lineHeight: 1 }}
                                title="Delete board"
                            >
                                ×
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {!activeBoard ? (
                <EmptyState
                    title="Your creative canvas awaits"
                    description="Create a board above to map projects, dreams, or curious thoughts alongside your journal."
                />
            ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div className="hygge-layered-wrap">
                        <div className="joy-board-canvas" style={{ borderRadius: 24 }}>
                            <ReactFlow
                                nodes={nodes}
                                edges={edges}
                                nodeTypes={flowMemo}
                                onNodesChange={onNodesChange}
                                onEdgesChange={onEdgesChange}
                                onNodeDragStop={handleNodeDragStop}
                                onConnect={handleConnect}
                                onEdgeClick={handleEdgeClick}
                                fitView
                            >
                                <Background color="#EAE0D0" gap={20} />
                                <Controls />
                            </ReactFlow>
                        </div>
                    </div>

                    {/* Floating Oat Pill Dock for Idea Boards */}
                    <div style={{ display: "flex", justifyContent: "center" }}>
                        <div className="hygge-floating-dock">
                            <button
                                type="button"
                                onClick={() => setShowNewCardSheet(true)}
                                className="hygge-dock-primary"
                                title="Add Idea Card"
                                aria-label="Add Idea Card"
                            >
                                <Plus size={18} />
                            </button>
                            <button
                                type="button"
                                onClick={handleBrainstorm}
                                className="hygge-dock-btn"
                                title="Suggest Idea Sparks (AI)"
                                aria-label="Suggest Idea Sparks"
                            >
                                <Sparkles size={18} />
                            </button>
                            <span style={{ fontSize: 12, color: "var(--text-muted)", paddingRight: 8 }}>
                                {nodes.length} {nodes.length === 1 ? "card" : "cards"}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* Floating Sheet: New Idea Card */}
            {showNewCardSheet && (
                <div className="joy-bottom-sheet-backdrop" onClick={(e) => e.target === e.currentTarget && setShowNewCardSheet(false)}>
                    <form onSubmit={handleAddCard} className="joy-bottom-sheet">
                        <div className="joy-sheet-handle" />
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ fontSize: 16, fontWeight: 700 }}>New Idea Card</span>
                            <button
                                type="button"
                                onClick={() => setShowNewCardSheet(false)}
                                style={{ width: 32, height: 32, borderRadius: "50%", border: "none", background: "var(--accent-light)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                            >
                                <X size={15} />
                            </button>
                        </div>
                        <input
                            type="text"
                            className="joy-input"
                            placeholder="Card title"
                            value={cardForm.title}
                            onChange={(e) => setCardForm((p) => ({ ...p, title: e.target.value }))}
                        />
                        <textarea
                            rows={2}
                            className="joy-textarea"
                            placeholder="Notes or details..."
                            value={cardForm.content}
                            onChange={(e) => setCardForm((p) => ({ ...p, content: e.target.value }))}
                        />
                        <input
                            type="text"
                            className="joy-input"
                            placeholder="Category (e.g. career, project)"
                            value={cardForm.category}
                            onChange={(e) => setCardForm((p) => ({ ...p, category: e.target.value }))}
                        />
                        <select
                            className="joy-select"
                            value={cardForm.linked_entry_id}
                            onChange={(e) => setCardForm((p) => ({ ...p, linked_entry_id: e.target.value }))}
                        >
                            <option value="">Link journal entry (optional)</option>
                            {entries.map((entry) => (
                                <option key={entry.id} value={entry.id}>
                                    {entry.entry_date} — {entry.title || "Untitled"}
                                </option>
                            ))}
                        </select>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            {CARD_COLORS.map((col) => (
                                <button
                                    key={col}
                                    type="button"
                                    onClick={() => setCardForm((p) => ({ ...p, color: col }))}
                                    style={{
                                        width: 26,
                                        height: 26,
                                        borderRadius: "50%",
                                        background: col,
                                        border: cardForm.color === col ? "2px solid var(--accent)" : "1px solid var(--border)",
                                        cursor: "pointer",
                                    }}
                                />
                            ))}
                        </div>
                        <button type="submit" className="joy-btn joy-btn--hygge">
                            Place on Board
                        </button>
                    </form>
                </div>
            )}

            {/* Floating Sheet: AI Brainstorm Sparks */}
            {showSparksSheet && (
                <div className="joy-bottom-sheet-backdrop" onClick={(e) => e.target === e.currentTarget && setShowSparksSheet(false)}>
                    <div className="joy-bottom-sheet">
                        <div className="joy-sheet-handle" />
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ fontSize: 16, fontWeight: 700 }}>Idea Sparks</span>
                            <button
                                type="button"
                                onClick={() => setShowSparksSheet(false)}
                                style={{ width: 32, height: 32, borderRadius: "50%", border: "none", background: "var(--accent-light)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                            >
                                <X size={15} />
                            </button>
                        </div>
                        {brainstorming && <div style={{ fontSize: 13, color: "var(--text-muted)", padding: 12 }}>Gathering fresh angles...</div>}
                        {error && <div style={{ color: "#DC2626", fontSize: 13 }}>{error}</div>}
                        {sparks.map((s, i) => (
                            <div key={i} className="joy-surface-muted" style={{ fontSize: 13 }}>
                                <strong>{s.title}</strong>
                                <p style={{ color: "var(--text-secondary)", margin: "4px 0 8px" }}>{s.content}</p>
                                <button
                                    type="button"
                                    onClick={() => addSparkToBoard(s)}
                                    className="joy-btn joy-btn--sm joy-btn--soft"
                                >
                                    + Add to Board
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
