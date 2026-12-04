import type { Metadata } from "next";
import "./globals.css";
import { OfflineStatus } from "./offline-status";
import { appRoot } from "../app-path";
export const metadata: Metadata = {
  title: "KitchenOps | 週間献立と調理",
  manifest: appRoot + "manifest.webmanifest",
  icons: {
    icon: appRoot + "kitchenops.svg",
    apple: appRoot + "kitchenops-192.png",
  },
  description: "工程ごとに、使う器具と分量を確認できます。",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <header className="mast">
          <div className="mast-inner">
            <span className="brand-icon" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="brand">KitchenOps</span>
          </div>
        </header>
        {children}
        <OfflineStatus />
      </body>
    </html>
  );
}
