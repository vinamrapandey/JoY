import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { BookHeart, Lock } from "lucide-react";

const GOOGLE_SVG = (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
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
                <div style={{ maxWidth: 390, width: "100%" }}>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 14, color: "var(--accent)", fontWeight: 700, fontSize: 13, letterSpacing: "0.06em" }}>
                        <BookHeart size={18} /> JOY JOURNAL
                    </div>

                    <h1 className="joy-serif" style={{ fontSize: "2.15rem", fontWeight: 500, lineHeight: 1.15, marginBottom: 8 }}>
                        {tab === "signin" ? "A quiet space for your thoughts." : "Begin your personal journal."}
                    </h1>
                    <p style={{ color: "var(--text-muted)", fontSize: 14, marginBottom: 24, lineHeight: 1.55 }}>
                        Write freely, check in with your mood, and reflect at your own pace—with private-by-default AI.
                    </p>

                    {!isFirebaseConfigured && devAuthEnabled && (
                        <div className="joy-card" style={{ background: "var(--bg)", marginBottom: 20 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                                <Lock size={14} color="var(--accent)" /> Local Preview Mode
                            </div>
                            <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 14, lineHeight: 1.5 }}>
                                Firebase sign-in is deferred for later. Enter your local journal right away to write, explore insights, and test BYOK AI.
                            </p>
                            <button
                                type="button"
                                className="joy-btn joy-btn--primary"
                                style={{ width: "100%" }}
                                onClick={() => {
                                    loginLocalDev();
                                    navigate("/");
                                }}
                            >
                                Start Journaling
                            </button>
                        </div>
                    )}

                    {isFirebaseConfigured && (
                        <>
                            <div style={{ display: "flex", gap: 20, marginBottom: 20, borderBottom: "1px solid var(--border)" }}>
                                {["signin", "signup"].map((mode) => (
                                    <button
                                        key={mode}
                                        type="button"
                                        onClick={() => {
                                            setTab(mode);
                                            setError("");
                                        }}
                                        style={{
                                            paddingBottom: 10,
                                            background: "none",
                                            border: "none",
                                            borderBottom: tab === mode ? "2px solid var(--accent)" : "2px solid transparent",
                                            cursor: "pointer",
                                            fontWeight: 600,
                                            fontSize: 13,
                                            color: tab === mode ? "var(--accent)" : "var(--text-muted)",
                                            marginBottom: -1,
                                        }}
                                    >
                                        {mode === "signin" ? "Sign In" : "Create Account"}
                                    </button>
                                ))}
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                {tab === "signup" && (
                                    <input
                                        className="joy-input"
                                        placeholder="Your Name"
                                        value={form.username}
                                        onChange={upd("username")}
                                    />
                                )}
                                <input
                                    className="joy-input"
                                    placeholder="you@example.com"
                                    type="email"
                                    value={form.email}
                                    onChange={upd("email")}
                                />
                                <input
                                    className="joy-input"
                                    placeholder="Password"
                                    type="password"
                                    value={form.password}
                                    onChange={upd("password")}
                                />
                                {tab === "signup" && (
                                    <input
                                        className="joy-input"
                                        placeholder="Confirm Password"
                                        type="password"
                                        value={form.confirm}
                                        onChange={upd("confirm")}
                                    />
                                )}

                                {error && (
                                    <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626", borderRadius: 12, padding: "10px 14px", fontSize: 13 }}>
                                        {error}
                                    </div>
                                )}

                                <button type="button" onClick={submit} disabled={loading} className="joy-btn joy-btn--primary" style={{ marginTop: 4 }}>
                                    {loading ? "Please wait..." : tab === "signin" ? "Sign In" : "Create Private Journal"}
                                </button>

                                <button type="button" onClick={googleAuth} disabled={loading} className="joy-btn">
                                    {GOOGLE_SVG} {tab === "signin" ? "Continue with Google" : "Sign up with Google"}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>

            <div className="login-illustration-area">
                <div className="joy-card" style={{ maxWidth: 400, padding: 30 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.05em", color: "var(--accent)", textTransform: "uppercase" }}>
                        Evening Reflection · Gentle
                    </span>
                    <h2 className="joy-serif" style={{ fontSize: "1.55rem", fontWeight: 400, marginTop: 12, marginBottom: 14, lineHeight: 1.35 }}>
                        “What is one ordinary moment from today you would like to remember a year from now?”
                    </h2>
                    <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.65 }}>
                        Warm paper, thoughtful prompts, quiet mood tracking, and memories that belong strictly to you.
                    </p>
                </div>
            </div>
        </div>
    );
}
