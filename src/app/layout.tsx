import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nitya Sundaram ERP | Education Management",
  description: "Paperless Education Management ERP for Activity & Academic Programmes",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
