import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import OfflineStatus from "../pwa";

export const metadata: Metadata = {
  title: "Squarelark — Chess adventures",
  description: "Your first chess moves, at your pace. Explore a little chess together on this device.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon-180.png" },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="en"><body>{children}<OfflineStatus /></body></html>;
}
