"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ExternalLink,
  FileText,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  MessageSquare,
  Plus,
  Reply,
  Send,
  Trash2,
  Upload,
} from "lucide-react";

type Session = {
  id: string;
  name: string;
  status: string;
  phone: string | null;
};

type InteractiveButton = {
  type: "reply" | "url";
  label: string;
  value: string;
};

type Template = {
  id: string;
  name: string;
  kind: "text" | "image" | "document" | "interactive";
  body: string;
  footer?: string;
  mediaUrl?: string;
  fileName?: string;
  buttons?: InteractiveButton[];
};

export default function TemplatesPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [sessionId, setSessionId] = useState("");
  const [to, setTo] = useState("");
  const [kind, setKind] = useState<"text" | "image" | "document" | "interactive">("interactive");
  const [text, setText] = useState(
    "Hey! Check out our Free Growth Guide & Services below.",
  );
  const [footer, setFooter] = useState("Powered by WA Brezix");
  const [mediaUrl, setMediaUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [buttons, setButtons] = useState<InteractiveButton[]>([
    { type: "reply", label: "Get Free Guide", value: "1" },
    { type: "url", label: "Visit Website", value: "https://www.justautomate.pro" },
  ]);
  const [tplName, setTplName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    const [sRes, tRes] = await Promise.all([
      fetch("/api/wa/sessions", { cache: "no-store" }),
      fetch("/api/wa/templates", { cache: "no-store" }),
    ]);
    const sData = await sRes.json().catch(() => ({}));
    const tData = await tRes.json().catch(() => ({}));
    const list: Session[] = Array.isArray(sData.sessions) ? sData.sessions : [];
    setSessions(list);
    if (!sessionId) {
      const connected = list.find((x) => x.status === "connected") || list[0];
      if (connected) setSessionId(connected.id);
    }
    if (Array.isArray(tData.templates)) setTemplates(tData.templates);
  }, [sessionId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleUpload(file: File) {
    setUploading(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/wa/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setMediaUrl(data.url);
      setFileName(data.fileName || file.name);
      setNotice({ type: "ok", msg: `Uploaded ${data.fileName}` });
    } catch (err) {
      setNotice({ type: "err", msg: err instanceof Error ? err.message : "Upload failed" });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function sendNow(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setNotice(null);
    try {
      const res = await fetch("/api/wa/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          to,
          kind,
          text,
          footer: kind === "interactive" ? footer : undefined,
          mediaUrl: kind === "text" ? undefined : mediaUrl,
          fileName: kind === "document" ? fileName : undefined,
          buttons: kind === "interactive" ? buttons : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Send failed");
      setNotice({ type: "ok", msg: "Message sent on WhatsApp!" });
    } catch (err) {
      setNotice({ type: "err", msg: err instanceof Error ? err.message : "Send failed" });
    } finally {
      setSending(false);
    }
  }

  async function saveTemplate() {
    if (!tplName.trim()) {
      setNotice({ type: "err", msg: "Enter a template name first." });
      return;
    }
    setNotice(null);
    const res = await fetch("/api/wa/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: tplName.trim(),
        kind,
        body: text,
        footer: kind === "interactive" ? footer : undefined,
        mediaUrl: kind === "text" ? undefined : mediaUrl,
        fileName: kind === "document" ? fileName : undefined,
        buttons: kind === "interactive" ? buttons : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ type: "err", msg: data.error || "Could not save template" });
      return;
    }
    setTplName("");
    setNotice({ type: "ok", msg: "Template saved!" });
    await load();
  }

  async function deleteTemplate(id: string) {
    await fetch(`/api/wa/templates/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Templates &amp; Quick Send
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Send Text, Image, PDF Document, or a single Interactive Card with Visit &amp; Quick Reply buttons.
        </p>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {notice.msg}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Composer */}
        <form
          onSubmit={sendNow}
          className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs xl:col-span-7"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>WhatsApp Session</span>
              <select
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              >
                <option value="">Select session</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.status})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Recipient Phone</span>
              <input
                type="text"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="91XXXXXXXXXX"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </label>
          </div>

          {/* Message Type Pills */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "interactive", label: "Interactive Card", icon: LayoutTemplate },
                { id: "text", label: "Text", icon: MessageSquare },
                { id: "image", label: "Image", icon: ImageIcon },
                { id: "document", label: "PDF Document", icon: FileText },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setKind(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  kind === id
                    ? "border-emerald-600 bg-emerald-50 text-emerald-700 shadow-2xs"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>

          {kind !== "text" && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  {kind === "document"
                    ? "PDF File or URL"
                    : kind === "interactive"
                      ? "Card Header Image (optional)"
                      : "Image File or URL"}
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  accept={
                    kind === "document"
                      ? "application/pdf,.pdf"
                      : "image/png,image/jpeg,image/webp"
                  }
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUpload(f);
                  }}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                  {uploading ? "Uploading…" : "Upload"}
                </button>
              </div>
              <input
                type="text"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder={
                  kind === "document"
                    ? "/uploads/... or https://.../guide.pdf"
                    : "/uploads/... or https://.../cover.png"
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
              />
              {kind === "document" && (
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  placeholder="Document filename (e.g. Free-Guide.pdf)"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                />
              )}
            </div>
          )}

          <label className="block space-y-1 text-xs font-semibold text-slate-700">
            <span>{kind === "text" || kind === "interactive" ? "Message Body" : "Caption (optional)"}</span>
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write your WhatsApp message here…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </label>

          {/* Interactive Card Footer + Buttons (Reply / Visit URL) */}
          {kind === "interactive" && (
            <div className="space-y-3 rounded-xl border border-emerald-200/70 bg-emerald-50/30 p-3.5">
              <label className="block space-y-1 text-xs font-semibold text-slate-700">
                <span>Card Footer (optional)</span>
                <input
                  type="text"
                  value={footer}
                  onChange={(e) => setFooter(e.target.value)}
                  placeholder="e.g. Powered by WA Brezix"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                />
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Card Buttons ({buttons.length}/3)
                  </span>
                  {buttons.length < 3 && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setButtons((b) => [
                            ...b,
                            { type: "reply", label: "Quick Reply", value: `reply_${b.length + 1}` },
                          ])
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Reply size={11} /> + Reply
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setButtons((b) => [
                            ...b,
                            { type: "url", label: "Visit Link", value: "https://" },
                          ])
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <ExternalLink size={11} /> + Visit URL
                      </button>
                    </div>
                  )}
                </div>

                {buttons.map((btn, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-[90px_1fr_1fr_auto] items-center gap-1.5"
                  >
                    <select
                      value={btn.type}
                      onChange={(e) => {
                        const next = [...buttons];
                        next[idx] = {
                          ...btn,
                          type: e.target.value as "reply" | "url",
                        };
                        setButtons(next);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium"
                    >
                      <option value="reply">Reply</option>
                      <option value="url">Visit URL</option>
                    </select>
                    <input
                      type="text"
                      value={btn.label}
                      onChange={(e) => {
                        const next = [...buttons];
                        next[idx] = { ...btn, label: e.target.value };
                        setButtons(next);
                      }}
                      placeholder="Button label"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={btn.value}
                      onChange={(e) => {
                        const next = [...buttons];
                        next[idx] = { ...btn, value: e.target.value };
                        setButtons(next);
                      }}
                      placeholder={btn.type === "url" ? "https://..." : "Reply ID (e.g. 1)"}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setButtons((b) => b.filter((_, i) => i !== idx))}
                      className="p-1.5 text-rose-500 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="Template name…"
                className="w-36 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void saveTemplate()}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Plus size={13} /> Save
              </button>
            </div>
            <button
              type="submit"
              disabled={sending || !sessionId || !to.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Send Now
            </button>
          </div>
        </form>

        {/* Right Column: Live WhatsApp Preview + Saved Templates */}
        <div className="space-y-5 xl:col-span-5">
          {/* Live WhatsApp Bubble Preview */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                Live WhatsApp Preview
              </span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-700">
                {kind}
              </span>
            </div>
            <div className="rounded-2xl bg-[#efeae2] p-4">
              <div className="max-w-[290px] overflow-hidden rounded-2xl rounded-tl-sm bg-white shadow-xs">
                {mediaUrl && kind !== "text" && kind !== "document" && (
                  <img
                    src={mediaUrl}
                    alt="Header preview"
                    className="h-36 w-full object-cover"
                  />
                )}
                {kind === "document" && (
                  <div className="flex items-center gap-2.5 bg-slate-50 px-3 py-2.5 border-b border-slate-100">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                      <FileText size={16} />
                    </span>
                    <span className="truncate text-xs font-semibold text-slate-800">
                      {fileName || "document.pdf"}
                    </span>
                  </div>
                )}
                <div className="p-3 space-y-1">
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                    {text || "Your message preview appears here…"}
                  </p>
                  {kind === "interactive" && footer && (
                    <p className="text-[10px] text-slate-400 pt-1">{footer}</p>
                  )}
                </div>
                {kind === "interactive" && buttons.length > 0 && (
                  <div className="divide-y divide-slate-100 border-t border-slate-100">
                    {buttons.map((b, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-sky-600"
                      >
                        {b.type === "url" ? (
                          <ExternalLink size={12} />
                        ) : (
                          <Reply size={12} />
                        )}
                        {b.label || "Button"}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Saved Templates */}
          <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Saved Templates ({templates.length})
            </h2>
            {templates.length === 0 ? (
              <p className="text-xs text-slate-500">No saved templates yet.</p>
            ) : (
              <div className="space-y-2">
                {templates.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{t.name}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 ring-1 ring-slate-200">
                        {t.kind}
                      </span>
                    </div>
                    {t.body && (
                      <p className="line-clamp-2 text-xs text-slate-600">{t.body}</p>
                    )}
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setKind(t.kind);
                          setText(t.body || "");
                          setFooter(t.footer || "");
                          setMediaUrl(t.mediaUrl || "");
                          setFileName(t.fileName || "");
                          if (t.buttons) setButtons(t.buttons);
                        }}
                        className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Load into sender
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteTemplate(t.id)}
                        className="text-rose-500 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
