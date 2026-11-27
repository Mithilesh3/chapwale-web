"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  isCustomerAuthConfigured,
  observeCustomerAuthState,
  signOutCustomer,
  type User,
} from "../lib/customer-auth";
import {
  createOrUpdateCustomerProfile,
  ensureCustomerProfileFromAuthUser,
  getCustomerProfile,
  updateCustomerLastLogin,
} from "../lib/customer-profile";
import { type CustomerAuthOpenOptions, type CustomerProfile } from "../types/customer";
import CustomerAuthDrawer from "../components/auth/customer-auth-drawer";

type CustomerAuthContextValue = {
  user: User | null;
  profile: CustomerProfile | null;
  loading: boolean;
  isConfigured: boolean;
  isAuthenticated: boolean;
  openAuthDrawer: (options?: CustomerAuthOpenOptions) => void;
  closeAuthDrawer: () => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(null);

type DrawerState = {
  open: boolean;
  preferredMethod: "phone";
  postLoginRedirect: string | null;
  sessionId: number;
};

const initialDrawerState: DrawerState = {
  open: false,
  preferredMethod: "phone",
  postLoginRedirect: null,
  sessionId: 0,
};

function normalizeIndianPhone(value: string): string {
  const digits = value.replace(/\D/g, "");

  if (digits.startsWith("91") && digits.length === 12) {
    return digits.slice(2);
  }

  return digits;
}

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const hasFirebaseConfig = Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID
  );
  const isConfigured = hasFirebaseConfig;
  const isRuntimeReady = isConfigured && isCustomerAuthConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(isRuntimeReady);
  const [drawerState, setDrawerState] = useState<DrawerState>(initialDrawerState);

  const loadProfile = useCallback(async (uid: string, authUser?: User | null) => {
    let nextProfile = await getCustomerProfile(uid);

    const normalizedAuthPhone = normalizeIndianPhone(authUser?.phoneNumber ?? "");
    const hasProfilePhone = Boolean(nextProfile?.phone && nextProfile.phone.trim().length > 0);

    if (authUser && normalizedAuthPhone && !hasProfilePhone) {
      await ensureCustomerProfileFromAuthUser({
        uid: authUser.uid,
        phone: normalizedAuthPhone,
        name: authUser.displayName ?? nextProfile?.fullName ?? "",
        email: authUser.email ?? nextProfile?.email ?? "",
        photoURL: authUser.photoURL ?? nextProfile?.photoURL ?? "",
      });

      nextProfile = await getCustomerProfile(uid);
    }

    if (nextProfile && nextProfile.isProfileComplete) {
      await updateCustomerLastLogin(uid);
      const refreshed = await getCustomerProfile(uid);
      setProfile(refreshed ?? nextProfile);
      return;
    }

    setProfile(nextProfile);
  }, []);

  useEffect(() => {
    if (!isRuntimeReady) {
      return;
    }

    const unsubscribe = observeCustomerAuthState((nextUser) => {
      setUser(nextUser);

      if (!nextUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      void ensureCustomerProfileFromAuthUser({
        uid: nextUser.uid,
        phone: normalizeIndianPhone(nextUser.phoneNumber ?? ""),
        name: nextUser.displayName ?? "",
        email: nextUser.email ?? "",
        photoURL: nextUser.photoURL ?? "",
      })
        .then(() => loadProfile(nextUser.uid, nextUser))
        .catch(() => {
          setProfile(null);
        })
        .finally(() => {
          setLoading(false);
        });
    });

    return unsubscribe;
  }, [isRuntimeReady, loadProfile]);

  const openAuthDrawer = useCallback((options?: CustomerAuthOpenOptions) => {
    setDrawerState((previous) => ({
      open: true,
      preferredMethod: options?.preferredMethod ?? "phone",
      postLoginRedirect: options?.postLoginRedirect ?? null,
      sessionId: previous.sessionId + 1,
    }));
  }, []);

  const closeAuthDrawer = useCallback(() => {
    setDrawerState((previous) => ({ ...previous, open: false }));
  }, []);

  const logout = useCallback(async () => {
    await signOutCustomer();
    setDrawerState(initialDrawerState);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      return;
    }

    await loadProfile(user.uid, user);
  }, [loadProfile, user]);

  const handleAuthSuccess = useCallback(
    async (payload: {
      uid: string;
      fullName: string;
      phone: string;
      email?: string;
      authMethod: "phone" | "email";
    }) => {
      await createOrUpdateCustomerProfile(payload);
      await loadProfile(payload.uid, user);

      setDrawerState((previous) => {
        const redirect = previous.postLoginRedirect;

        if (redirect) {
          router.push(redirect);
        }

        return initialDrawerState;
      });
    },
    [loadProfile, router, user]
  );

  const contextValue = useMemo<CustomerAuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      isConfigured,
      isAuthenticated: Boolean(user) && Boolean(profile?.isProfileComplete),
      openAuthDrawer,
      closeAuthDrawer,
      logout,
      refreshProfile,
    }),
    [closeAuthDrawer, isConfigured, loading, logout, openAuthDrawer, profile, refreshProfile, user]
  );

  return (
    <CustomerAuthContext.Provider value={contextValue}>
      {children}
      <CustomerAuthDrawer
        key={`customer-auth-${drawerState.sessionId}`}
        open={drawerState.open}
        preferredMethod={drawerState.preferredMethod}
        currentUser={user}
        existingProfile={profile}
        onClose={closeAuthDrawer}
        onAuthenticated={handleAuthSuccess}
      />
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth(): CustomerAuthContextValue {
  const value = useContext(CustomerAuthContext);

  if (!value) {
    throw new Error("useCustomerAuth must be used inside CustomerAuthProvider.");
  }

  return value;
}
