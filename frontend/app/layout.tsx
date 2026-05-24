import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "LLM Space",
  description: "Local-first LLM debugging harness",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
