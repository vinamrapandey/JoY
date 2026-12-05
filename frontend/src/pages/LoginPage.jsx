import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const GOOGLE_SVG = (
    <svg width="20" height="20" viewBox="0 0 18 18" fill="none">
        <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908C16.658 14.013 17.64 11.705 17.64 9.2z" />
        <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" />
        <path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" />
        <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" />
    </svg>
);

export default function LoginPage() {
    const [tab, setTab] = useState("signin");
    const [form, setForm] = useState({ username: "", email: "", password: "", confirm: "" });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const {
        isFirebaseConfigured,
        devAuthEnabled,
        loginLocalDev,
        loginWithCredentials,
        registerWithCredentials,
        loginWithGoogle,
    } = useAuth();
    const navigate = useNavigate();

    const upd = (f) => (e) => setForm((p) => ({ ...p, [f]: e.target.value }));
    const clean = (msg) => msg?.replace("Firebase: ", "").replace(/\(auth\/[^)]+\)/, "").trim();

    const submit = async () => {
        setLoading(true);
        setError("");
        try {
            if (tab === "signin") {
                await loginWithCredentials(form.email, form.password);
            } else {
                if (form.password !== form.confirm) throw new Error("Passwords do not match");
                if (!form.username.trim()) throw new Error("Name is required");
                await registerWithCredentials(form.username.trim(), form.email, form.password);
            }
            navigate("/");
        } catch (e) {
            setError(clean(e.message));
        } finally {
            setLoading(false);
        }
    };

    const googleAuth = async () => {
        setError("");
        try {
            await loginWithGoogle();
            navigate("/");
        } catch (e) {
            setError(clean(e.message));
        }
    };

    return (
        <div className="login-screen-layout">
            <div className="login-form-area">
                <div style={{ maxWidth: 400, width: "100%", margin: "auto", display: "flex", flexDirection: "column" }}>
                    <div style={{ marginBottom: 24 }}>
                        <span style={{ fontSize: "0.95rem", color: "var(--accent)", fontWeight: 700, letterSpacing: "0.04em" }}>
                            JOY JOURNAL
                        </span>
                        <h2 style={{ fontSize: "2rem", fontWeight: 700, color: "var(--text-primary)", marginTop: 6, marginBottom: 6 }}>
                            {tab === "signin" ? "Welcome back." : "Begin your private space."}
                        </h2>
                        <p style={{ color: "var(--text-muted)", fontSize: "0.95rem" }}>
                            Prompt-led journaling designed around your pace, BYOK AI keys, and privacy.
                        </p>
                    </div>

                    {!isFirebaseConfigured && devAuthEnabled && (
                        <div
                            style={{
                                background: "var(--accent-light)",
                                border: "1px solid var(--border)",
                                borderRadius: 14,
                                padding: 18,
                                marginBottom: 20,
                            }}
                        >
                            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                                Local Dev Mode (Firebase setup deferred)
                            </div>
                            <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 14, lineHeight: 1.5 }}>
                                Firebase credentials are not configured yet. Continue as a local writer to test onboarding, journaling, BYOK AI, and reflections.
                            </p>
                            <button
                                onClick={() => {
                                    loginLocalDev();
                                    navigate("/");
                                }}
                                style={{
                                    width: "100%",
                                    padding: "12px 16px",
                                    borderRadius: 10,
                                    border: "none",
                                    background: "var(--accent)",
                                    color: "#fff",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                }}
                            >
                                Enter Local Journal
                            </button>
                        </div>
                    )}

                    {isFirebaseConfigured && (
                        <>
                            <div style={{ display: "flex", gap: 24, marginBottom: 24, borderBottom: "1px solid var(--border)" }}>
                                <button
                                    onClick={() => {
                                        setTab("signin");
                                        setError("");
                                    }}
                                    style={{
                                        paddingBottom: 12,
                                        background: "none",
                                        border: "none",
                                        borderBottom: tab === "signin" ? "2px solid var(--accent)" : "2px solid transparent",
                                        cursor: "pointer",
                                        fontWeight: 700,
                                        fontSize: 13,
                                        textTransform: "uppercase",
                                        color: tab === "signin" ? "var(--accent)" : "var(--text-muted)",
                                        marginBottom: -1,
                                    }}
                                >
                                    Sign In
                                </button>
                                <button
                                    onClick={() => {
                                        setTab("signup");
                                        setError("");
                                    }}
                                    style={{
                                        paddingBottom: 12,
                                        background: "none",
                                        border: "none",
                                        borderBottom: tab === "signup" ? "2px solid var(--accent)" : "2px solid transparent",
                                        cursor: "pointer",
                                        fontWeight: 700,
                                        fontSize: 13,
                                        textTransform: "uppercase",
                                        color: tab === "signup" ? "var(--accent)" : "var(--text-muted)",
                                        marginBottom: -1,
                                    }}
                                >
                                    Sign Up
                                </button>
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                {tab === "signup" && (
                                    <input
                                        placeholder="Your Name"
                                        value={form.username}
                                        onChange={upd("username")}
                                        style={{ width: "100%", padding: "12px 16px", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                                    />
                                )}
                                <input
                                    placeholder="you@example.com"
                                    type="email"
                                    value={form.email}
                                    onChange={upd("email")}
                                    style={{ width: "100%", padding: "12px 16px", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                                />
                                <input
                                    placeholder="Password"
                                    type="password"
                                    value={form.password}
                                    onChange={upd("password")}
                                    style={{ width: "100%", padding: "12px 16px", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                                />
                                {tab === "signup" && (
                                    <input
                                        placeholder="Confirm Password"
                                        type="password"
                                        value={form.confirm}
                                        onChange={upd("confirm")}
                                        style={{ width: "100%", padding: "12px 16px", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                                    />
                                )}

                                {error && (
                                    <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626", borderRadius: 12, padding: "12px 16px", fontSize: 13 }}>
                                        {error}
                                    </div>
                                )}

                                <button
                                    onClick={submit}
                                    disabled={loading}
                                    style={{ padding: 14, background: "var(--accent)", color: "#fff", border: "none", borderRadius: 12, fontSize: 15, fontWeight: 600, cursor: "pointer" }}
                                >
                                    {loading ? "Please wait..." : tab === "signin" ? "Sign In" : "Create Private Journal"}
                                </button>

                                <button
                                    onClick={googleAuth}
                                    disabled={loading}
                                    style={{ padding: 12, background: "#fff", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}
                                >
                                    {GOOGLE_SVG} {tab === "signin" ? "Sign in with Google" : "Sign up with Google"}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>

            <div className="login-illustration-area" style={{ flex: 1.2, background: "var(--accent)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 64 }}>
                <div style={{ maxWidth: 380, background: "#fff", borderRadius: 24, padding: 32, boxShadow: "0 30px 70px rgba(0,0,0,0.2)" }}>
                    <span style={{ background: "var(--accent-light)", color: "var(--accent)", fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 20 }}>
                        5 MIN • GENTLE PROMPT
                    </span>
                    <h3 style={{ fontSize: 19, fontWeight: 600, marginTop: 14, marginBottom: 10, color: "var(--text-primary)", lineHeight: 1.4 }}>
                        “What is one thing you handled quietly today that deserves credit?”
                    </h3>
                    <p style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.6 }}>
                        Mood-aware prompts, private photo memories, and selective AI reflection—only when you ask for it.
                    </p>
                </div>
            </div>
        </div>
    );
}
