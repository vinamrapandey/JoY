import { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import {
    BarChart3,
    BookOpen,
    Camera,
    Key,
    LayoutGrid,
    Menu,
    MessageCircle,
    PenLine,
    Sliders,
    X,
} from "lucide-react";

import { getProfile } from "./api";
import HyggeCoverCard from "./components/ui/HyggeCoverCard";
import ProtectedRoute from "./components/ProtectedRoute";
import SettingsModal from "./components/SettingsModal";
import { AuthProvider, useAuth } from "./context/AuthContext";
import EntryDetailPage from "./pages/EntryDetailPage";
import IdeaBoardsPage from "./pages/IdeaBoardsPage";
import JournalChatPage from "./pages/JournalChatPage";
import LoginPage from "./pages/LoginPage";
import OnboardingPage from "./pages/OnboardingPage";
import ReflectionsPage from "./pages/ReflectionsPage";
import ScanJournalPage from "./pages/ScanJournalPage";
import TimelinePage from "./pages/TimelinePage";
import WritePage from "./pages/WritePage";

function Sidebar({ onOpenSettings }) {
    const { user } = useAuth();
    const navItems = [
        { to: "/", end: true, icon: <PenLine size={18} strokeWidth={1.6} />, label: "Write Today" },
        { to: "/timeline", icon: <BookOpen size={18} strokeWidth={1.6} />, label: "Journal" },
        { to: "/reflections", icon: <BarChart3 size={18} strokeWidth={1.6} />, label: "Reflections" },
        { to: "/reflect-chat", icon: <MessageCircle size={18} strokeWidth={1.6} />, label: "Ask Journal" },
        { to: "/boards", icon: <LayoutGrid size={18} strokeWidth={1.6} />, label: "Idea Boards" },
        { to: "/scan", icon: <Camera size={18} strokeWidth={1.6} />, label: "Scan Paper" },
        { to: "/onboarding", icon: <Sliders size={18} strokeWidth={1.6} />, label: "Preferences" },
    ];

    return (
        <nav className="sidebar">
            <div style={{ padding: "24px 18px 18px" }}>
                <div className="joy-serif" style={{ fontSize: 24, fontWeight: 500, color: "var(--accent)", letterSpacing: "-0.02em" }}>
                    JoY
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                    Personal Reflection Space
                </div>
            </div>

            <div style={{ padding: "0 10px", flex: 1 }}>
                {navItems.map(({ to, end, icon, label }) => (
                    <NavLink
                        key={to}
                        to={to}
                        end={end}
                        className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
                    >
                        <span className="nav-link-icon">{icon}</span>
                        {label}
                    </NavLink>
                ))}
            </div>

            <div style={{ borderTop: "1px solid var(--border)", padding: "12px 10px" }}>
                <button
                    onClick={onOpenSettings}
                    style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        padding: "8px 10px",
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        textAlign: "left",
                    }}
                >
                    <div
                        style={{
                            width: 34,
                            height: 34,
                            borderRadius: "50%",
                            background: "var(--accent)",
                            color: "#fff",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: 600,
                            fontSize: "0.875rem",
                            flexShrink: 0,
                        }}
                    >
                        {user?.username?.[0]?.toUpperCase() || "J"}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontWeight: 500, fontSize: "0.875rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", margin: 0 }}>
                            {user?.username || "Writer"}
                        </p>
                        <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: 0, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {user?.email || ""}
                        </p>
                    </div>
                </button>
            </div>
        </nav>
    );
}

function MobileHeader({ user, onOpenSettings }) {
    return (
        <header className="mobile-header">
            <NavLink to="/" className="joy-serif" style={{ fontWeight: 500, fontSize: 22, color: "var(--accent)", textDecoration: "none", letterSpacing: "-0.02em" }}>
                JoY
            </NavLink>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <NavLink to="/scan" className="mobile-icon-btn" title="Scan Paper Journal" aria-label="Scan Paper">
                    <Camera size={18} strokeWidth={1.8} />
                </NavLink>
                <button onClick={onOpenSettings} className="mobile-avatar-btn" aria-label="User Settings">
                    {user?.username?.[0]?.toUpperCase() || "J"}
                </button>
            </div>
        </header>
    );
}

function MobileMoreSheet({ onClose, onOpenSettings }) {
    const navigate = useNavigate();

    const go = (path) => {
        onClose();
        navigate(path);
    };

    const items = [
        {
            icon: <LayoutGrid size={18} />,
            title: "Idea Boards",
            desc: "Brainstorm & connect thoughts",
            action: () => go("/boards"),
        },
        {
            icon: <Camera size={18} />,
            title: "Scan Paper Journal",
            desc: "Digitize handwritten pages",
            action: () => go("/scan"),
        },
        {
            icon: <Sliders size={18} />,
            title: "Journaling Preferences",
            desc: "Prompt tone, depth & boundaries",
            action: () => go("/onboarding"),
        },
        {
            icon: <Key size={18} />,
            title: "AI Keys (BYOK) & Export",
            desc: "Bring your own key & download data",
            action: () => {
                onClose();
                onOpenSettings();
            },
        },
    ];

    return (
        <div className="joy-bottom-sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="joy-bottom-sheet" role="dialog" aria-label="More navigation">
                <div className="joy-sheet-handle" />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "2px 4px 4px" }}>
                    <div>
                        <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>Explore JoY</div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Creative spaces & settings</div>
                    </div>
                    <button
                        onClick={onClose}
                        style={{
                            width: 34,
                            height: 34,
                            borderRadius: "50%",
                            background: "var(--accent-light)",
                            border: "none",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            color: "var(--text-primary)",
                        }}
                        aria-label="Close"
                    >
                        <X size={16} />
                    </button>
                </div>

                {items.map((item) => (
                    <button key={item.title} className="joy-sheet-item" onClick={item.action}>
                        <span className="joy-sheet-icon-badge">{item.icon}</span>
                        <div>
                            <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>{item.title}</div>
                            <div style={{ fontSize: 12, fontWeight: 400, color: "var(--text-muted)" }}>{item.desc}</div>
                        </div>
                    </button>
                ))}
            </div>
        </div>
    );
}

function MobileBottomNav({ onOpenMore }) {
    const navItems = [
        { to: "/", end: true, icon: <PenLine size={20} strokeWidth={1.8} />, label: "Write" },
        { to: "/timeline", icon: <BookOpen size={20} strokeWidth={1.8} />, label: "Journal" },
        { to: "/reflections", icon: <BarChart3 size={20} strokeWidth={1.8} />, label: "Insights" },
        { to: "/reflect-chat", icon: <MessageCircle size={20} strokeWidth={1.8} />, label: "Ask" },
    ];

    return (
        <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
            {navItems.map(({ to, end, icon, label }) => (
                <NavLink
                    key={to}
                    to={to}
                    end={end}
                    className={({ isActive }) => `mobile-nav-item ${isActive ? "active" : ""}`}
                >
                    <div className="mobile-nav-icon-wrap">{icon}</div>
                    <span>{label}</span>
                </NavLink>
            ))}
            <button
                type="button"
                onClick={onOpenMore}
                className="mobile-nav-item"
                style={{ background: "none", border: "none", cursor: "pointer" }}
            >
                <div className="mobile-nav-icon-wrap">
                    <Menu size={20} strokeWidth={1.8} />
                </div>
                <span>More</span>
            </button>
        </nav>
    );
}

function AuthenticatedLayout() {
    const { user } = useAuth();
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [moreOpen, setMoreOpen] = useState(false);
    const [profileChecked, setProfileChecked] = useState(false);
    const [needsOnboarding, setNeedsOnboarding] = useState(false);
    const [enteredSession, setEnteredSession] = useState(
        () => sessionStorage.getItem("joy_session_entered") === "1"
    );

    useEffect(() => {
        if (!user) return;
        getProfile()
            .then((p) => setNeedsOnboarding(!p.onboarded))
            .catch(() => {})
            .finally(() => setProfileChecked(true));
    }, [user]);

    if (!enteredSession) {
        const todayLabel = new Date().toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
        });
        return (
            <HyggeCoverCard
                title="JoY"
                overlayText="Let your thoughts cozy up on the pages of your journal"
                footerLabel="Daily Check-in"
                footerRight={todayLabel}
                ctaLabel="Start Journaling"
                onAction={() => {
                    sessionStorage.setItem("joy_session_entered", "1");
                    setEnteredSession(true);
                }}
            />
        );
    }

    return (
        <div className="app-layout">
            <Sidebar onOpenSettings={() => setSettingsOpen(true)} />
            <MobileHeader user={user} onOpenSettings={() => setSettingsOpen(true)} />
            <main className="app-main">
                <Routes>
                    <Route
                        path="/"
                        element={
                            profileChecked && needsOnboarding ? (
                                <Navigate to="/onboarding" replace />
                            ) : (
                                <WritePage />
                            )
                        }
                    />
                    <Route path="/timeline" element={<TimelinePage />} />
                    <Route path="/entry/:id" element={<EntryDetailPage />} />
                    <Route path="/reflections" element={<ReflectionsPage />} />
                    <Route path="/reflect-chat" element={<JournalChatPage />} />
                    <Route path="/boards" element={<IdeaBoardsPage />} />
                    <Route path="/scan" element={<ScanJournalPage />} />
                    <Route
                        path="/onboarding"
                        element={<OnboardingPage onCompleted={() => setNeedsOnboarding(false)} />}
                    />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </main>
            <MobileBottomNav onOpenMore={() => setMoreOpen(true)} />
            {moreOpen && (
                <MobileMoreSheet
                    onClose={() => setMoreOpen(false)}
                    onOpenSettings={() => setSettingsOpen(true)}
                />
            )}
            {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
        </div>
    );
}

export default function App() {
    return (
        <AuthProvider>
            <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route
                    path="/*"
                    element={
                        <ProtectedRoute>
                            <AuthenticatedLayout />
                        </ProtectedRoute>
                    }
                />
            </Routes>
        </AuthProvider>
    );
}
