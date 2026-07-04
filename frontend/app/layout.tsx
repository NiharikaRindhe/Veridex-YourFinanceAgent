import type { Metadata } from "next";
import "./globals.css";
import LayoutShell from "./layout-shell";

export const metadata: Metadata = {
  title: "FinSight — AI Financial Intelligence Agent",
  description: "Open-source, local-first, transparent intelligence dashboard for Indian & worldwide stock markets built with LangGraph and Unified MCP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full bg-[#090D16]">
        <LayoutShell>{children}</LayoutShell>
      </body>
    </html>
  );
}
