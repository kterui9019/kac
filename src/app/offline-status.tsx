"use client";
import { useState, useEffect } from "react";
import { observeOffline, type OfflineState } from "../pwa/registration";
export function OfflineStatus() {
  const [state, setState] = useState<OfflineState>("preparing");
  useEffect(
    () =>
      observeOffline(
        process.env.NODE_ENV === "production"
          ? navigator.serviceWorker
          : undefined,
        setState,
      ),
    [],
  );
  return (
    <footer
      className="offline-status"
      role="status"
      data-testid="offline-status"
    >
      {
        {
          preparing: "オフライン用の準備中…",
          ready: "オフラインで利用できます",
          unavailable: "オフラインの準備ができていません",
        }[state]
      }
    </footer>
  );
}
