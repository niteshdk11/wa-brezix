"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  FileText,
  MessageSquare,
  Radio,
  Sparkles,
} from "lucide-react";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Sessions",
    desc: "QR Connect & Status",
    icon: Radio,
  },
  {
    href: "/templates",
    label: "Templates",
    desc: "Text, Media & Cards",
    icon: FileText,
  },
  {
    href: "/workflows",
    label: "Workflows",
    desc: "Lead Magnet Bot",
    icon: Sparkles,
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [connectedCount, setConnectedCount] = useState(0);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch("/api/wa/sessions", { cache: "no-store" });
        const data = await res.json();
        if (!active || !Array.isArray(data.sessions)) return;
        setConnectedCount(
          data.sessions.filter((s: { status?: string }) => s.status === "connected")
            .length,
        );
      } catch {}
    };
    void poll();
    const id = setInterval(() => void poll(), 5000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:flex-col border-r border-slate-200/90 bg-white px-4 py-6 z-30">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 px-2 pb-6 border-b border-slate-100">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-sm">
            <MessageSquare size={19} />
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-slate-900">
              WA Brezix
            </span>
            <span className="block text-[11px] font-medium text-slate-500">
              WhatsApp Basics
            </span>
          </div>
        </Link>

        {/* Connection Pill */}
        <div className="mt-4 px-2">
          <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs">
            <span className="flex items-center gap-2 font-medium text-slate-600">
              <span
                className={`h-2 w-2 rounded-full ${
                  connectedCount > 0 ? "bg-emerald-500" : "bg-slate-300"
                }`}
              />
              Engine Live
            </span>
            <span className="font-bold text-slate-900">
              {connectedCount} active
            </span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="mt-6 flex-1 space-y-1.5">
          <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Navigation
          </p>
          {NAV_ITEMS.map(({ href, label, desc, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 transition ${
                  active
                    ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80 shadow-2xs"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    active
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <Icon size={15} />
                </span>
                <div className="min-w-0 leading-tight">
                  <span className="block text-xs font-bold">{label}</span>
                  <span className="block text-[11px] text-slate-500 truncate">
                    {desc}
                  </span>
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Upgrade Card */}
        <div className="mt-auto rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 to-slate-800 p-4 text-white shadow-sm">
          <p className="text-xs font-bold">Need End-to-End Automation?</p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
            Custom WhatsApp solutions for Real Estate or any business — let&apos;s connect.
          </p>
          <a
            href="https://www.justautomate.pro"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-400 transition"
          >
            Connect on JustAutomate <ArrowUpRight size={13} />
          </a>
        </div>
      </aside>

      {/* Mobile Bottom Nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur-md lg:hidden">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-4 py-1 text-[11px] font-semibold ${
                active ? "text-emerald-700" : "text-slate-500"
              }`}
            >
              <Icon size={18} />
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
