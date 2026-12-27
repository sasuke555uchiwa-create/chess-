import { useEffect, useState } from "react";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_STORAGE_KEY = "mirqab_pwa_install_dismissed";

interface PWAStoreState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  isDismissed: boolean;
}

function readStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function readIsIOS(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) && !/crios|fxios/.test(ua);
}

function readDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(DISMISS_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

const storeState: PWAStoreState = {
  deferredPrompt: null,
  isInstalled: readStandalone(),
  isIOS: readIsIOS(),
  isDismissed: readDismissed(),
};

const listeners = new Set<() => void>();
let listenersBound = false;

function notifyListeners() {
  for (const fn of Array.from(listeners)) {
    fn();
  }
}

function bindGlobalPWAListeners() {
  if (listenersBound || typeof window === "undefined") return;
  listenersBound = true;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    storeState.deferredPrompt = e as BeforeInstallPromptEvent;
    storeState.isInstalled = readStandalone();
    notifyListeners();
  });

  window.addEventListener("appinstalled", () => {
    storeState.deferredPrompt = null;
    storeState.isInstalled = true;
    notifyListeners();
  });

  const mediaQuery = window.matchMedia?.("(display-mode: standalone)");
  if (mediaQuery && typeof mediaQuery.addEventListener === "function") {
    mediaQuery.addEventListener("change", (e) => {
      if (e.matches) {
        storeState.isInstalled = true;
        storeState.deferredPrompt = null;
        notifyListeners();
      }
    });
  }
}

bindGlobalPWAListeners();

export function usePWAInstall() {
  const [, setTick] = useState(0);

  useEffect(() => {
    bindGlobalPWAListeners();
    storeState.isInstalled = readStandalone();
    storeState.isIOS = readIsIOS();
    const listener = () => setTick((n) => n + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    const promptEvent = storeState.deferredPrompt;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === "accepted") {
      storeState.isInstalled = true;
      storeState.deferredPrompt = null;
      notifyListeners();
      return true;
    }
    return false;
  };

  const dismiss = () => {
    storeState.isDismissed = true;
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // Ignore storage failures
    }
    notifyListeners();
  };

  return {
    isInstallable: Boolean(storeState.deferredPrompt),
    isInstalled: storeState.isInstalled,
    isIOS: storeState.isIOS,
    isDismissed: storeState.isDismissed,
    install,
    dismiss,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  return isOnline;
}
