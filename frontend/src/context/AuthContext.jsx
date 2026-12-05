import { createContext, useContext, useState, useEffect } from "react";
import { auth, isFirebaseConfigured } from "../firebase";
import {
    onAuthStateChanged,
    signOut,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signInWithPopup,
    GoogleAuthProvider,
    updateProfile,
} from "firebase/auth";

const AuthContext = createContext(null);
const DEV_SESSION_KEY = "joy_dev_session";
const DEV_AUTH_ENABLED = import.meta.env.VITE_DEV_AUTH_BYPASS === "true" || !isFirebaseConfigured;

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!isFirebaseConfigured || !auth) {
            const saved = localStorage.getItem(DEV_SESSION_KEY);
            if (saved === "active" && DEV_AUTH_ENABLED) {
                setToken("dev-local-token");
                setUser({
                    id: "local-dev-user",
                    username: "Local Writer",
                    email: "local@joy.dev",
                    isLocalDev: true,
                });
            }
            setLoading(false);
            return undefined;
        }

        return onAuthStateChanged(auth, async (firebaseUser) => {
            if (firebaseUser) {
                const idToken = await firebaseUser.getIdToken();
                setToken(idToken);
                setUser({
                    id: firebaseUser.uid,
                    username: firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "Writer",
                    email: firebaseUser.email,
                    photoURL: firebaseUser.photoURL,
                });
            } else {
                setUser(null);
                setToken(null);
            }
            setLoading(false);
        });
    }, []);

    useEffect(() => {
        if (!isFirebaseConfigured || !auth) return undefined;
        const interval = setInterval(async () => {
            if (auth.currentUser) {
                const newToken = await auth.currentUser.getIdToken(true);
                setToken(newToken);
            }
        }, 50 * 60 * 1000);
        return () => clearInterval(interval);
    }, []);

    const loginWithCredentials = (email, password) => {
        if (!auth) throw new Error("Firebase is not configured yet.");
        return signInWithEmailAndPassword(auth, email, password);
    };

    const loginWithGoogle = () => {
        if (!auth) throw new Error("Firebase is not configured yet.");
        return signInWithPopup(auth, new GoogleAuthProvider());
    };

    const registerWithCredentials = async (username, email, password) => {
        if (!auth) throw new Error("Firebase is not configured yet.");
        const result = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(result.user, { displayName: username });
        return result.user;
    };

    const loginLocalDev = () => {
        localStorage.setItem(DEV_SESSION_KEY, "active");
        setToken("dev-local-token");
        setUser({
            id: "local-dev-user",
            username: "Local Writer",
            email: "local@joy.dev",
            isLocalDev: true,
        });
    };

    const logout = async () => {
        localStorage.removeItem(DEV_SESSION_KEY);
        if (auth) {
            await signOut(auth);
        }
        setUser(null);
        setToken(null);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                loading,
                isFirebaseConfigured,
                devAuthEnabled: DEV_AUTH_ENABLED,
                logout,
                loginLocalDev,
                loginWithCredentials,
                registerWithCredentials,
                loginWithGoogle,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);
