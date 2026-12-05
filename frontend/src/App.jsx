import { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { BarChart3, BookOpen, Camera, LayoutGrid, MessageCircle, PenLine, Sliders } from "lucide-react";

import { getProfile } from "./api";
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
            <div style={{ padding: "24px 20px" }}>
                <div style={{ fontSize: 20, fontWeight: 700, color: "var(--accent)", letterSpacing: "-0.02em" }}>
                    JoY Journal
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                    Private Reflection Space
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
                            width: 32,
                            height: 32,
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
            <NavLink to="/" style={{ fontWeight: 700, fontSize: 17, color: "var(--accent)", textDecoration: "none" }}>
                JoY Journal
            </NavLink>
            <button onClick={onOpenSettings} className="mobile-avatar-btn" aria-label="User Settings">
                {user?.username?.[0]?.toUpperCase() || "J"}
            </button>
        </header>
    );
}

function MobileBottomNav() {
    const navItems = [
        { to: "/", end: true, icon: <PenLine size={19} strokeWidth={1.75} />, label: "Write" },
        { to: "/timeline", icon: <BookOpen size={19} strokeWidth={1.75} />, label: "Journal" },
        { to: "/boards", icon: <LayoutGrid size={19} strokeWidth={1.75} />, label: "Ideas" },
        { to: "/scan", icon: <Camera size={19} strokeWidth={1.75} />, label: "Scan" },
        { to: "/reflections", icon: <BarChart3 size={19} strokeWidth={1.75} />, label: "Insights" },
    ];

    return (
        <nav className="mobile-bottom-nav">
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
        </nav>
    );
}

function AuthenticatedLayout() {
    const { user } = useAuth();
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [profileChecked, setProfileChecked] = useState(false);
    const [needsOnboarding, setNeedsOnboarding] = useState(false);

    useEffect(() => {
        if (!user) return;
        getProfile()
            .then((p) => setNeedsOnboarding(!p.onboarded))
            .catch(() => {})
            .finally(() => setProfileChecked(true));
    }, [user]);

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
            <MobileBottomNav />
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
