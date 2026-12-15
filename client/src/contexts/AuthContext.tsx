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
import { auth, googleProvider } from "@/lib/firebase";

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

function formatAuthErrorAr(err: unknown): string | null {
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
    return "تم حظر نافذة تسجيل الدخول من المتصفح. يرجى السماح بالنوافذ المنبثقة والمحاولة مجدداً.";
  }
  if (code === "auth/network-request-failed") {
    return "تعذّر الاتصال بخدمة المصادقة. تحقق من اتصال الشبكة.";
  }
  if (code === "auth/unauthorized-domain") {
    return "نطاق التشغيل غير مصرح به في إعدادات Firebase Auth.";
  }
  return "تعذّر تسجيل الدخول عبر Google. حاول مرة أخرى.";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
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
        toast.success(
          `أهلاً ${cred.user.displayName || "بك"}! تم تفعيل المزامنة السحابية.`
        );
      }
      return cred.user ?? null;
    } catch (err) {
      const msg = formatAuthErrorAr(err);
      if (msg) {
        toast.error(msg);
      }
      return null;
    } finally {
      setSigningIn(false);
    }
  }, [signingIn]);

  const signOut = useCallback(async () => {
    try {
      await firebaseSignOut(auth);
      toast.info("تم تسجيل الخروج.");
    } catch {
      toast.error("تعذّر تسجيل الخروج.");
    }
  }, []);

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
