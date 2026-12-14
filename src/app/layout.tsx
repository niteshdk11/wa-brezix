import type { Metadata } from "next";
import "./globals.css";
import Sidebar from "@/components/Sidebar";

export const metadata: Metadata = {
  title: "WA Brezix — WhatsApp Basics & Lead Magnet Bot",
  description:
    "Connect WhatsApp via QR, send Text/Image/PDF/Interactive Cards, and run a free Lead Magnet & Services auto-reply bot.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f8faf9] text-slate-900">
        <Sidebar />
        <div className="min-h-screen lg:pl-64 flex flex-col">
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-7 pb-24 sm:px-8 lg:pb-10">
            {children}
          </main>
          <footer className="border-t border-slate-200/80 bg-white/80 py-3.5">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:px-8">
              <span>
                <strong className="text-slate-700">WA Brezix</strong> · Free WhatsApp Basics
              </span>
              <a
                href="https://www.justautomate.pro"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-emerald-700 hover:underline"
              >
                justautomate.pro →
              </a>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
