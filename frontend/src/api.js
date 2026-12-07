import axios from "axios";
import { auth, isFirebaseConfigured } from "./firebase";

const DEFAULT_API_URL = import.meta.env.VITE_API_URL || "";
export const API_URL_STORAGE_KEY = "joy_api_url";

export function getApiBaseUrl() {
    const saved = localStorage.getItem(API_URL_STORAGE_KEY);
    if (saved && saved.trim()) {
        return saved.trim().replace(/\/+$/, "");
    }
    if (typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.()) {
        return "http://10.0.2.2:8000";
    }
    return DEFAULT_API_URL;
}

export const api = axios.create({ baseURL: "/api" });

export const BYOK_STORAGE_KEY = "joy_api_keys";

export function getStoredByokKeys() {
    try {
        return JSON.parse(localStorage.getItem(BYOK_STORAGE_KEY) || "{}");
    } catch {
        return {};
    }
}

function byokHeaders() {
    const keys = getStoredByokKeys();
    const headers = {};
    if (keys.groq) headers["X-Groq-Key"] = keys.groq.trim();
    if (keys.gemini) headers["X-Gemini-Key"] = keys.gemini.trim();
    if (keys.openai) headers["X-OpenAI-Key"] = keys.openai.trim();
    if (keys.jina) headers["X-Jina-Key"] = keys.jina.trim();
    if (keys.sarvam) headers["X-Sarvam-Key"] = keys.sarvam.trim();
    return headers;
}

api.interceptors.request.use(async (config) => {
    const base = getApiBaseUrl();
    if (config.baseURL === "/api") {
        config.baseURL = `${base}/api`;
    } else if (config.baseURL === "" || config.baseURL === DEFAULT_API_URL) {
        config.baseURL = base;
    }
    if (isFirebaseConfigured && auth?.currentUser) {
        const token = await auth.currentUser.getIdToken();
        config.headers.Authorization = `Bearer ${token}`;
    } else if (localStorage.getItem("joy_dev_session") === "active") {
        config.headers.Authorization = "Bearer dev-local-token";
    }
    return config;
});

// ─── Account & Profile ─────────────────────────────────────────

export const getMe = () =>
    api.get("/auth/me", { baseURL: getApiBaseUrl() }).then((r) => r.data);

export const getProfile = () =>
    api.get("/profile").then((r) => r.data);

export const saveProfile = (data) =>
    api.put("/profile", data).then((r) => r.data);

// ─── Prompts ───────────────────────────────────────────────────

export const recommendPrompt = (params) =>
    api
        .post("/prompts/recommend", params, {
            headers: params.use_ai ? byokHeaders() : {},
        })
        .then((r) => r.data);

export const listPromptTemplates = (intensity) =>
    api.get("/prompts/templates", { params: intensity ? { intensity } : {} }).then((r) => r.data);

// ─── Journal Entries ───────────────────────────────────────────

export const createEntry = (data) =>
    api
        .post("/entries", data, {
            headers: data.allow_ai_processing ? byokHeaders() : {},
        })
        .then((r) => r.data);

export const listEntries = (params = {}) =>
    api.get("/entries", { params }).then((r) => r.data);

export const getEntry = (id) =>
    api.get(`/entries/${id}`).then((r) => r.data);

export const updateEntry = (id, data) =>
    api
        .patch(`/entries/${id}`, data, {
            headers: data.allow_ai_processing ? byokHeaders() : {},
        })
        .then((r) => r.data);

export const deleteEntry = (id) =>
    api.delete(`/entries/${id}`);

export const transcribeVoice = (audioFile) => {
    const formData = new FormData();
    formData.append("audio", audioFile);
    return api
        .post("/entries/transcribe", formData, {
            headers: {
                "Content-Type": "multipart/form-data",
                ...byokHeaders(),
            },
        })
        .then((r) => r.data);
};

export const generateFollowups = (entryId) =>
    api.post(`/entries/${entryId}/followups`, {}, { headers: byokHeaders() }).then((r) => r.data);

export const semanticSearchEntries = (q, topK = 8) =>
    api
        .get("/entries/search/semantic", {
            params: { q, top_k: topK },
            headers: byokHeaders(),
        })
        .then((r) => r.data);

export const exportEntries = async (format = "markdown") => {
    const res = await api.get("/entries/export", {
        params: { format },
        responseType: "blob",
    });
    return res.data;
};

// ─── Reflections & Mood Analytics (Phase 2) ────────────────────

export const getMoodStats = (days = 30) =>
    api.get("/reflections/mood-stats", { params: { days } }).then((r) => r.data);

export const listReflections = () =>
    api.get("/reflections").then((r) => r.data);

export const generateReflection = (data) =>
    api.post("/reflections/generate", data, { headers: byokHeaders() }).then((r) => r.data);

export const deleteReflection = (reportId) =>
    api.delete(`/reflections/${reportId}`);

// ─── Journal Chat (Phase 2) ────────────────────────────────────

export const listJournalChatSessions = () =>
    api.get("/journal-chat/sessions").then((r) => r.data);

export const getJournalChatMessages = (sessionId) =>
    api.get(`/journal-chat/sessions/${sessionId}/messages`).then((r) => r.data);

export const sendJournalChatMessage = (message, sessionId = null) =>
    api
        .post("/journal-chat/message", { message, session_id: sessionId }, { headers: byokHeaders() })
        .then((r) => r.data);

export const deleteJournalChatSession = (sessionId) =>
    api.delete(`/journal-chat/sessions/${sessionId}`);

// ─── Media Attachments ─────────────────────────────────────────

export const uploadMedia = (file, entryId = null) => {
    const formData = new FormData();
    formData.append("file", file);
    if (entryId) {
        formData.append("entry_id", entryId);
    }
    return api
        .post("/media", formData, {
            headers: { "Content-Type": "multipart/form-data" },
        })
        .then((r) => r.data);
};

export const fetchMediaBlobUrl = async (mediaId) => {
    const res = await api.get(`/media/${mediaId}`, { responseType: "blob" });
    return URL.createObjectURL(res.data);
};

export const deleteMedia = (mediaId) =>
    api.delete(`/media/${mediaId}`);

// ─── Idea Boards (Phase 3) ─────────────────────────────────────

export const listBoards = () =>
    api.get("/boards").then((r) => r.data);

export const createBoard = (data) =>
    api.post("/boards", data).then((r) => r.data);

export const getBoard = (boardId) =>
    api.get(`/boards/${boardId}`).then((r) => r.data);

export const deleteBoard = (boardId) =>
    api.delete(`/boards/${boardId}`);

export const createBoardCard = (boardId, data) =>
    api.post(`/boards/${boardId}/cards`, data).then((r) => r.data);

export const updateBoardCard = (boardId, cardId, data) =>
    api.patch(`/boards/${boardId}/cards/${cardId}`, data).then((r) => r.data);

export const deleteBoardCard = (boardId, cardId) =>
    api.delete(`/boards/${boardId}/cards/${cardId}`);

export const createBoardConnection = (boardId, data) =>
    api.post(`/boards/${boardId}/connections`, data).then((r) => r.data);

export const deleteBoardConnection = (boardId, connectionId) =>
    api.delete(`/boards/${boardId}/connections/${connectionId}`);

export const brainstormBoard = (boardId, focus = "") =>
    api.post(`/boards/${boardId}/brainstorm`, { focus }, { headers: byokHeaders() }).then((r) => r.data);

// ─── Physical-to-Digital Scans (Phase 4) ───────────────────────

export const extractScanEntry = (file, languageHint = "auto", allowAi = false) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("language_hint", languageHint);
    formData.append("allow_ai_processing", String(allowAi));
    return api
        .post("/scans/extract", formData, {
            headers: {
                "Content-Type": "multipart/form-data",
                ...byokHeaders(),
            },
        })
        .then((r) => r.data);
};

export const confirmScanEntry = (entryId, data) =>
    api
        .post(`/scans/${entryId}/confirm`, data, {
            headers: data.allow_ai_processing ? byokHeaders() : {},
        })
        .then((r) => r.data);

export default api;
