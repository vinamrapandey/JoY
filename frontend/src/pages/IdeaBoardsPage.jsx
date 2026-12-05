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
import { BookOpen, Plus, Sparkles, Trash2 } from "lucide-react";

const CARD_COLORS = ["#FFFFFF", "#FEF3C7", "#E0F2FE", "#FCE7F3", "#DCFCE7"];

function IdeaCardNode({ data }) {
    return (
        <div
            style={{
                background: data.color || "#FFFFFF",
                border: "1px solid var(--border)",
                borderRadius: 12,
                padding: 14,
                width: 220,
                boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
            }}
        >
            <Handle type="target" position={Position.Top} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span
                    style={{
                        fontSize: 10,
                        fontWeight: 700,
                        textTransform: "uppercase",
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: "var(--accent-light)",
                        color: "var(--accent)",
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
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4, color: "var(--text-primary)" }}>
                {data.title}
            </div>
            {data.content && (
                <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45, marginBottom: 6 }}>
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
                        color: "var(--accent)",
                    }}
                >
                    <BookOpen size={12} /> Linked Journal Entry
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
        setBrainstorming(true);
        setError("");
        try {
            const res = await brainstormBoard(activeBoard.id, "");
            setSparks(res.sparks || []);
        } catch (err) {
            setError(err.response?.data?.detail || "Brainstorming failed. Add an AI key in Settings.");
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
            color: "#FEF3C7",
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
        <div style={{ maxWidth: 1120, margin: "0 auto", paddingBottom: 40 }}>
            <div className="page-header" style={{ marginBottom: 16 }}>
                <div>
                    <h1 className="page-header-title">Idea Boards</h1>
                    <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 4 }}>
                        Arrange ideas freely, connect concepts, and link cards back to journal entries. Click any connection line to remove it.
                    </p>
                </div>
                <form onSubmit={handleCreateBoard} style={{ display: "flex", gap: 8 }}>
                    <input
                        type="text"
                        placeholder="New board title..."
                        value={newBoardTitle}
                        onChange={(e) => setNewBoardTitle(e.target.value)}
                        style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "#fff", fontSize: 13 }}
                    />
                    <button
                        type="submit"
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 10, border: "none", background: "var(--accent)", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" }}
                    >
                        <Plus size={15} /> Create Board
                    </button>
                </form>
            </div>

            {/* Board Tabs */}
            {boards.length > 0 && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
                    {boards.map((b) => (
                        <div
                            key={b.id}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                padding: "6px 12px",
                                borderRadius: 999,
                                border: activeBoard?.id === b.id ? "1px solid var(--accent)" : "1px solid var(--border)",
                                background: activeBoard?.id === b.id ? "var(--accent-light)" : "#fff",
                                fontSize: 13,
                            }}
                        >
                            <button
                                onClick={() => handleSelectBoard(b.id)}
                                style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 600, color: activeBoard?.id === b.id ? "var(--accent)" : "var(--text-primary)" }}
                            >
                                {b.title}
                            </button>
                            <button
                                onClick={() => handleDeleteBoard(b.id)}
                                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}
                                title="Delete board"
                            >
                                ×
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {!activeBoard ? (
                <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: 16, padding: 40, textAlign: "center", color: "var(--text-muted)" }}>
                    Create your first Idea Board above to start mapping thoughts and linking journal entries.
                </div>
            ) : (
                <div style={{ display: "grid", gridTemplateColumns: "290px 1fr", gap: 16, alignItems: "start" }}>
                    {/* Left Panel: Add Card + AI Brainstorm */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                        <form
                            onSubmit={handleAddCard}
                            style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}
                        >
                            <div style={{ fontSize: 13, fontWeight: 700 }}>Add Idea Card</div>
                            <input
                                type="text"
                                placeholder="Card title"
                                value={cardForm.title}
                                onChange={(e) => setCardForm((p) => ({ ...p, title: e.target.value }))}
                                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", fontSize: 13 }}
                            />
                            <textarea
                                rows={3}
                                placeholder="Notes or details..."
                                value={cardForm.content}
                                onChange={(e) => setCardForm((p) => ({ ...p, content: e.target.value }))}
                                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", fontSize: 13, resize: "vertical" }}
                            />
                            <input
                                type="text"
                                placeholder="Category (e.g. career, project)"
                                value={cardForm.category}
                                onChange={(e) => setCardForm((p) => ({ ...p, category: e.target.value }))}
                                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", fontSize: 13 }}
                            />
                            <select
                                value={cardForm.linked_entry_id}
                                onChange={(e) => setCardForm((p) => ({ ...p, linked_entry_id: e.target.value }))}
                                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", fontSize: 13, background: "#fff" }}
                            >
                                <option value="">Link journal entry (optional)</option>
                                {entries.map((entry) => (
                                    <option key={entry.id} value={entry.id}>
                                        {entry.entry_date} — {entry.title || "Untitled"}
                                    </option>
                                ))}
                            </select>
                            <div style={{ display: "flex", gap: 6 }}>
                                {CARD_COLORS.map((col) => (
                                    <button
                                        key={col}
                                        type="button"
                                        onClick={() => setCardForm((p) => ({ ...p, color: col }))}
                                        style={{
                                            width: 22,
                                            height: 22,
                                            borderRadius: "50%",
                                            background: col,
                                            border: cardForm.color === col ? "2px solid var(--accent)" : "1px solid var(--border)",
                                            cursor: "pointer",
                                        }}
                                    />
                                ))}
                            </div>
                            <button
                                type="submit"
                                style={{ padding: "9px 12px", borderRadius: 8, border: "none", background: "var(--accent)", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" }}
                            >
                                Add to Board
                            </button>
                        </form>

                        <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: 14, padding: 16 }}>
                            <button
                                type="button"
                                disabled={brainstorming}
                                onClick={handleBrainstorm}
                                style={{
                                    width: "100%",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: 6,
                                    padding: "9px 12px",
                                    borderRadius: 8,
                                    border: "1px solid var(--accent)",
                                    background: "var(--accent-light)",
                                    color: "var(--accent)",
                                    fontWeight: 600,
                                    fontSize: 13,
                                    cursor: "pointer",
                                }}
                            >
                                <Sparkles size={14} /> {brainstorming ? "Brainstorming..." : "AI Brainstorm Sparks"}
                            </button>
                            {error && <div style={{ color: "#DC2626", fontSize: 12, marginTop: 8 }}>{error}</div>}
                            {sparks.length > 0 && (
                                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
                                    {sparks.map((s, i) => (
                                        <div key={i} style={{ padding: 10, borderRadius: 8, background: "var(--hover-fill)", fontSize: 12 }}>
                                            <strong>{s.title}</strong>
                                            <p style={{ color: "var(--text-secondary)", margin: "4px 0" }}>{s.content}</p>
                                            <button
                                                type="button"
                                                onClick={() => addSparkToBoard(s)}
                                                style={{ fontSize: 11, fontWeight: 600, color: "var(--accent)", background: "none", border: "none", cursor: "pointer" }}
                                            >
                                                + Place on board
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Canvas */}
                    <div
                        style={{
                            height: 580,
                            background: "#fff",
                            border: "1px solid var(--border)",
                            borderRadius: 16,
                            overflow: "hidden",
                        }}
                    >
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
                            <Background />
                            <Controls />
                        </ReactFlow>
                    </div>
                </div>
            )}
        </div>
    );
}
