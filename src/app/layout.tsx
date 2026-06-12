import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Office World Cup 2026",
  description: "Office prediction league for the 2026 World Cup",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        <nav className="sticky top-0 z-10 border-b bg-white">
          <div className="mx-auto flex max-w-3xl gap-4 overflow-x-auto p-3 text-sm font-medium">
            <Link href="/">⚽ Today</Link>
            <Link href="/fixtures">Fixtures</Link>
            <Link href="/leaderboard">Leaderboard</Link>
            <Link href="/bonus">Bonus picks</Link>
          </div>
        </nav>
        <div className="mx-auto max-w-3xl p-4">{children}</div>
      </body>
    </html>
  );
}
