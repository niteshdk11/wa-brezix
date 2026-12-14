"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  LogOut,
  Plus,
  QrCode,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";

type Session = {
  id: string;
  name: string;
  status: "disconnected" | "connecting" | "qr" | "connected";
  phone: string | null;
  qrDataUrl: string | null;
  autoReply: boolean;
  workflowId: "none" | "lead_magnet";
  createdAt: string;
  lastConnectedAt: string | null;
};

export default function SessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/wa/sessions", { cache: "no-store" });
      const data = await res.json();
      if (Array.isArray(data.sessions)) setSessions(data.sessions);
    } catch {
      // engine may still be starting
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 2500);
    return () => clearInterval(timer);
  }, [load]);

  async function createSession(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || creating) return;
    setCreating(true);
    setError("");
    try {
      const res = await fetch("/api/wa/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create session");
      setName("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create session");
    } finally {
      setCreating(false);
    }
  }

  async function updateSession(id: string, patch: Partial<Pick<Session, "autoReply" | "workflowId">>) {
    setBusyId(id);
    try {
      await fetch(`/api/wa/sessions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function connect(id: string) {
    setBusyId(id);
    try {
      await fetch(`/api/wa/sessions/${id}/connect`, { method: "POST" });
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function disconnect(id: string, logout = false) {
    setBusyId(id);
    try {
      await fetch(`/api/wa/sessions/${id}/disconnect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logout }),
      });
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function removeSession(id: string) {
    if (!window.confirm("Delete this WhatsApp session?")) return;
    setBusyId(id);
    try {
      await fetch(`/api/wa/sessions/${id}`, { method: "DELETE" });
      await load();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            WhatsApp Sessions
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create a session, scan the QR code with WhatsApp, and attach your Lead Magnet workflow.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* Add Session Card */}
      <form
        onSubmit={createSession}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Session name (e.g. Agency Lead Bot)"
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={creating || !name.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer"
        >
          {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
          Add Session &amp; Get QR
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Sessions List */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading sessions…
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <QrCode size={32} className="mx-auto text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            No WhatsApp sessions yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Enter a session name above and scan the QR code to connect your WhatsApp in seconds.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">{s.name}</h2>
                    {s.status === "connected" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        <CheckCircle2 size={12} /> Connected
                      </span>
                    ) : s.status === "qr" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                        <QrCode size={12} /> Scan QR Code
                      </span>
                    ) : s.status === "connecting" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200">
                        <Loader2 size={12} className="animate-spin" /> Connecting…
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        <WifiOff size={12} /> Disconnected
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {s.phone ? `Linked number: +${s.phone}` : "Not linked yet"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {s.status === "disconnected" ? (
                    <button
                      type="button"
                      disabled={busyId === s.id}
                      onClick={() => void connect(s.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Wifi size={13} /> Connect
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === s.id}
                      onClick={() => void disconnect(s.id, true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                    >
                      <LogOut size={13} /> Disconnect
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === s.id}
                    onClick={() => void removeSession(s.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                    title="Delete session"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {/* QR Code Display */}
              {s.status === "qr" && s.qrDataUrl && (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-5 sm:flex-row">
                  <img
                    src={s.qrDataUrl}
                    alt="WhatsApp QR Code"
                    className="h-52 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-xs"
                  />
                  <div className="space-y-1.5 text-center sm:text-left">
                    <p className="text-sm font-bold text-slate-900">
                      Scan with WhatsApp on your phone
                    </p>
                    <ol className="list-decimal space-y-1 pl-4 text-xs text-slate-600 text-left">
                      <li>Open WhatsApp → Menu (⋮) or Settings</li>
                      <li>Tap <strong>Linked Devices</strong> → <strong>Link a Device</strong></li>
                      <li>Point your camera at this QR code</li>
                    </ol>
                  </div>
                </div>
              )}

              {/* Workflow & Auto-Reply Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <label className="font-semibold text-slate-700">Active Workflow:</label>
                  <select
                    value={s.workflowId}
                    disabled={busyId === s.id}
                    onChange={(e) =>
                      void updateSession(s.id, {
                        workflowId: e.target.value as "none" | "lead_magnet",
                      })
                    }
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  >
                    <option value="lead_magnet">Lead Magnet &amp; Services Bot</option>
                    <option value="none">None (Manual Send Only)</option>
                  </select>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={s.autoReply}
                    disabled={busyId === s.id}
                    onChange={(e) =>
                      void updateSession(s.id, { autoReply: e.target.checked })
                    }
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  Auto-Reply {s.autoReply ? "ON" : "OFF"}
                </label>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
