"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { doc, getDoc } from "firebase/firestore";
import {
  isAdminAuthConfigured,
  observeAdminAuthState,
  signInAdmin,
  signOutAdmin,
  type User,
} from "../lib/firebase-auth";
import { db } from "../lib/firebase";

type AdminProfile = {
  uid: string;
  role: "admin";
  active: true;
  name: string;
};

type AdminAuthContextValue = {
  user: User | null;
  adminProfile: AdminProfile | null;
  loading: boolean;
  isAuthenticated: boolean;
  isConfigured: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

type AdminAccessCheckResult = {
  authorized: boolean;
  profile: AdminProfile | null;
};

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);
const AUTH_COOKIE_NAME = "admin_session";

function setAdminSessionCookie(isAuthenticated: boolean): void {
  if (typeof document === "undefined") {
    return;
  }

  if (!isAuthenticated) {
    document.cookie = `${AUTH_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
    return;
  }

  const isSecure = window.location.protocol === "https:";
  const secureDirective = isSecure ? "; Secure" : "";
  document.cookie = `${AUTH_COOKIE_NAME}=1; Path=/; Max-Age=2592000; SameSite=Lax${secureDirective}`;
}

function getAuthErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code: unknown }).code);

    if (code.includes("auth/invalid-credential")) {
      return "Invalid email or password.";
    }

    if (code.includes("auth/too-many-requests")) {
      return "Too many attempts. Please try again later.";
    }

    if (code.includes("auth/network-request-failed")) {
      return "Network error. Check your internet connection and try again.";
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Authentication failed. Please try again.";
}

async function checkAdminAccess(uid: string): Promise<AdminAccessCheckResult> {
  if (!db) {
    return { authorized: false, profile: null };
  }

  const snapshot = await getDoc(doc(db, "admins", uid));

  if (!snapshot.exists()) {
    return { authorized: false, profile: null };
  }

  const data = snapshot.data() as Record<string, unknown>;
  const role = typeof data.role === "string" ? data.role.trim().toLowerCase() : "";
  const active = data.active === true;

  if (role !== "admin" || !active) {
    return { authorized: false, profile: null };
  }

  return {
    authorized: true,
    profile: {
      uid,
      role: "admin",
      active: true,
      name: typeof data.name === "string" ? data.name : "",
    },
  };
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const hasFirebaseConfig = Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID
  );
  const isConfigured = hasFirebaseConfig;
  const isRuntimeReady = isConfigured && isAdminAuthConfigured() && Boolean(db);
  const [user, setUser] = useState<User | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(isRuntimeReady);
  const [error, setError] = useState<string | null>(
    isRuntimeReady ? null : "Firebase Authentication is not configured."
  );
  const authCheckVersionRef = useRef(0);

  useEffect(() => {
    if (!isConfigured) {
      setAdminSessionCookie(false);
      return;
    }

    if (!isRuntimeReady) {
      setAdminSessionCookie(false);
      return;
    }

    let active = true;

    const unsubscribe = observeAdminAuthState((nextUser) => {
      const version = authCheckVersionRef.current + 1;
      authCheckVersionRef.current = version;

      if (!nextUser) {
        setUser(null);
        setAdminProfile(null);
        setError(null);
        setLoading(false);
        setAdminSessionCookie(false);
        return;
      }

      setLoading(true);
      setError(null);

      void checkAdminAccess(nextUser.uid)
        .then(async (result) => {
          if (!active || authCheckVersionRef.current !== version) {
            return;
          }

          if (!result.authorized || !result.profile) {
            await signOutAdmin().catch(() => undefined);

            if (!active || authCheckVersionRef.current !== version) {
              return;
            }

            setUser(null);
            setAdminProfile(null);
            setError("You are not authorized.");
            setLoading(false);
            setAdminSessionCookie(false);
            return;
          }

          setUser(nextUser);
          setAdminProfile(result.profile);
          setError(null);
          setLoading(false);
          setAdminSessionCookie(true);
        })
        .catch(async () => {
          await signOutAdmin().catch(() => undefined);

          if (!active || authCheckVersionRef.current !== version) {
            return;
          }

          setUser(null);
          setAdminProfile(null);
          setError("Unable to verify admin access right now.");
          setLoading(false);
          setAdminSessionCookie(false);
        });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isConfigured, isRuntimeReady]);

  const login = useCallback(
    async (email: string, password: string) => {
      if (!isConfigured) {
        const message = "Firebase Authentication is not configured.";
        setError(message);
        throw new Error(message);
      }

      if (!isAdminAuthConfigured() || !db) {
        const message = "Firebase Authentication is not configured.";
        setError(message);
        throw new Error(message);
      }

      setError(null);

      try {
        const nextUser = await signInAdmin(email, password);
        const access = await checkAdminAccess(nextUser.uid);

        if (!access.authorized || !access.profile) {
          await signOutAdmin().catch(() => undefined);
          setAdminSessionCookie(false);
          setUser(null);
          setAdminProfile(null);
          setLoading(false);
          setError("You are not authorized.");
          throw new Error("You are not authorized.");
        }

        setUser(nextUser);
        setAdminProfile(access.profile);
        setLoading(false);
        setError(null);
        setAdminSessionCookie(true);
      } catch (nextError) {
        if (nextError instanceof Error && nextError.message === "You are not authorized.") {
          throw nextError;
        }

        const message = getAuthErrorMessage(nextError);
        setError(message);
        throw new Error(message);
      }
    },
    [isConfigured]
  );

  const logout = useCallback(async () => {
    setError(null);

    try {
      await signOutAdmin();
      setAdminSessionCookie(false);
      setUser(null);
      setAdminProfile(null);
    } catch (nextError) {
      const message = getAuthErrorMessage(nextError);
      setError(message);
      throw new Error(message);
    }
  }, []);

  const isAuthenticated = Boolean(user) && Boolean(adminProfile);

  const contextValue = useMemo<AdminAuthContextValue>(
    () => ({
      user,
      adminProfile,
      loading,
      isAuthenticated,
      isConfigured,
      error,
      login,
      logout,
    }),
    [adminProfile, error, isAuthenticated, isConfigured, loading, login, logout, user]
  );

  return <AdminAuthContext.Provider value={contextValue}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthContextValue {
  const value = useContext(AdminAuthContext);

  if (!value) {
    throw new Error("useAdminAuth must be used inside AdminAuthProvider.");
  }

  return value;
}
