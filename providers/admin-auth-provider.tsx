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
  /** True when the session could not be checked (network/timeout), as opposed to "not an admin". */
  sessionCheckFailed: boolean;
  retrySessionCheck: () => void;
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

const NOT_CONFIGURED_MESSAGE =
  "Admin login is unavailable: Firebase is not configured for this site. Check the NEXT_PUBLIC_FIREBASE_* settings.";
const NOT_AUTHORIZED_MESSAGE =
  "This account does not have admin access. An owner must add it to the Firestore \"admins\" collection with role \"admin\" and active true.";
const ACCESS_CHECK_FAILED_MESSAGE =
  "Signed in, but admin access could not be verified. Please try again.";
const SESSION_CHECK_FAILED_MESSAGE =
  "Could not check your admin session. Check your internet connection and press Retry.";
const SESSION_CHECK_TIMEOUT_MS = 15_000;

class SessionCheckTimeoutError extends Error {}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new SessionCheckTimeoutError("Timed out")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function isPermissionDenied(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && String((error as { code: unknown }).code).includes("permission-denied");
}

// Every message here is safe to show on the login screen; raw Firebase errors never are.
function getAuthErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code: unknown }).code);

    if (
      code.includes("auth/invalid-credential") ||
      code.includes("auth/invalid-login-credentials") ||
      code.includes("auth/wrong-password") ||
      code.includes("auth/user-not-found")
    ) {
      return "Incorrect email or password. Check both and try again.";
    }

    if (code.includes("auth/invalid-email")) {
      return "Enter a valid email address.";
    }

    if (code.includes("auth/user-disabled")) {
      return "This admin account has been disabled in Firebase Authentication.";
    }

    if (code.includes("auth/too-many-requests")) {
      return "Too many failed attempts. Please wait a few minutes and try again.";
    }

    if (code.includes("auth/network-request-failed")) {
      return "Network error. Check your internet connection and try again.";
    }

    if (code.includes("auth/operation-not-allowed")) {
      return "Email/password sign-in is turned off for this Firebase project. Enable it in Firebase Console > Authentication > Sign-in method.";
    }

    if (
      code.includes("auth/invalid-api-key") ||
      code.includes("auth/api-key-not-valid") ||
      code.includes("auth/app-not-authorized") ||
      code.includes("auth/unauthorized-domain") ||
      code.includes("auth/configuration-not-found")
    ) {
      return "Firebase is not configured correctly for this site. Check the Firebase web app settings and the authorized domains.";
    }

    if (code.includes("permission-denied")) {
      return ACCESS_CHECK_FAILED_MESSAGE;
    }

    return `Sign-in failed (${code}). Please try again.`;
  }

  return "Sign-in failed. Please try again.";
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
  const [sessionCheckFailed, setSessionCheckFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const retrySessionCheck = useCallback(() => {
    setSessionCheckFailed(false);
    setError(null);
    setLoading(true);
    setRetryCount((count) => count + 1);
  }, []);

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
    let authAnswered = false;

    // Firebase normally reports the stored session within a second or two. If it never does
    // (network down, storage blocked), stop waiting and offer a retry instead of spinning forever.
    const startupTimer = setTimeout(() => {
      if (!active || authAnswered) {
        return;
      }
      setLoading(false);
      setSessionCheckFailed(true);
      setError(SESSION_CHECK_FAILED_MESSAGE);
    }, SESSION_CHECK_TIMEOUT_MS);

    const unsubscribe = observeAdminAuthState((nextUser) => {
      authAnswered = true;
      clearTimeout(startupTimer);
      const version = authCheckVersionRef.current + 1;
      authCheckVersionRef.current = version;
      setSessionCheckFailed(false);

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

      void withTimeout(checkAdminAccess(nextUser.uid), SESSION_CHECK_TIMEOUT_MS)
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
            setError(NOT_AUTHORIZED_MESSAGE);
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
        .catch(async (checkError: unknown) => {
          if (isPermissionDenied(checkError)) {
            // The rules refused to show this admin record: not an admin.
            await signOutAdmin().catch(() => undefined);
            if (!active || authCheckVersionRef.current !== version) {
              return;
            }
            setUser(null);
            setAdminProfile(null);
            setError(ACCESS_CHECK_FAILED_MESSAGE);
            setLoading(false);
            setAdminSessionCookie(false);
            return;
          }

          // Network problem or timeout: keep the Firebase session (do not log the admin out
          // because of a dropped connection) and let them retry.
          if (!active || authCheckVersionRef.current !== version) {
            return;
          }
          setUser(null);
          setAdminProfile(null);
          setSessionCheckFailed(true);
          setError(SESSION_CHECK_FAILED_MESSAGE);
          setLoading(false);
        });
    });

    return () => {
      active = false;
      clearTimeout(startupTimer);
      unsubscribe();
    };
  }, [isConfigured, isRuntimeReady, retryCount]);

  const login = useCallback(
    async (email: string, password: string) => {
      if (!isConfigured || !isAdminAuthConfigured() || !db) {
        setError(NOT_CONFIGURED_MESSAGE);
        throw new Error(NOT_CONFIGURED_MESSAGE);
      }

      setError(null);

      const refuse = async (message: string): Promise<never> => {
        // Never leave a Firebase session behind for an account that did not pass the admin check.
        await signOutAdmin().catch(() => undefined);
        setAdminSessionCookie(false);
        setUser(null);
        setAdminProfile(null);
        setLoading(false);
        setError(message);
        throw new Error(message);
      };

      let nextUser: User;
      try {
        nextUser = await signInAdmin(email, password);
      } catch (signInError) {
        const message = getAuthErrorMessage(signInError);
        setError(message);
        throw new Error(message);
      }

      let access: AdminAccessCheckResult;
      try {
        access = await withTimeout(checkAdminAccess(nextUser.uid), SESSION_CHECK_TIMEOUT_MS);
      } catch (accessError) {
        return refuse(accessError instanceof SessionCheckTimeoutError ? SESSION_CHECK_FAILED_MESSAGE : getAuthErrorMessage(accessError));
      }

      if (!access.authorized || !access.profile) {
        return refuse(NOT_AUTHORIZED_MESSAGE);
      }

      setUser(nextUser);
      setAdminProfile(access.profile);
      setLoading(false);
      setError(null);
      setSessionCheckFailed(false);
      setAdminSessionCookie(true);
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
      sessionCheckFailed,
      retrySessionCheck,
      login,
      logout,
    }),
    [adminProfile, error, isAuthenticated, isConfigured, loading, login, logout, retrySessionCheck, sessionCheckFailed, user]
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
