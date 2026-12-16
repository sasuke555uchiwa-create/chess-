import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { auth, googleProvider } from "@/lib/firebase";
import type { TranslationKey } from "@/lib/i18n";

export interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  loading: boolean;
  signInWithGoogle: () => Promise<User | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  authReady: false,
  loading: true,
  signInWithGoogle: async () => null,
  signOut: async () => undefined,
});

function formatAuthErrorKey(err: unknown): TranslationKey | null {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";

  if (
    code === "auth/popup-closed-by-user" ||
    code === "auth/cancelled-popup-request"
  ) {
    return null;
  }
  if (code === "auth/popup-blocked") {
    return "toast.authPopupBlocked";
  }
  return "toast.authFailed";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
      },
      () => {
        setUser(null);
        setAuthReady(true);
      }
    );
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    if (signingIn) return null;
    setSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        toast.success(t("toast.signInSuccess"));
      }
      return cred.user ?? null;
    } catch (err) {
      const key = formatAuthErrorKey(err);
      if (key) {
        toast.error(t(key));
      }
      return null;
    } finally {
      setSigningIn(false);
    }
  }, [signingIn, t]);

  const signOut = useCallback(async () => {
    try {
      await firebaseSignOut(auth);
      toast.info(t("toast.signOutSuccess"));
    } catch {
      toast.error(t("toast.authFailed"));
    }
  }, [t]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      loading: !authReady || signingIn,
      signInWithGoogle,
      signOut,
    }),
    [user, authReady, signingIn, signInWithGoogle, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
