"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, FileText, Image as ImageIcon, Loader2, PhoneCall, Save, Upload } from "lucide-react";

type Workflow = {
  id: "lead_magnet";
  name: string;
  brandName: string;
  triggerKeywords: string[];
  welcomeMessage: string;
  option1Label: string;
  option1Caption: string;
  option1ResourceUrl: string;
  option1PdfUrl: string;
  option1PdfName: string;
  option2Label: string;
  option2PricingText: string;
  option2ImageUrl: string;
  option2PortfolioUrl: string;
  option3Label: string;
  option3AskText: string;
  option3BookingLink: string;
  option3ConfirmText: string;
};

type Enquiry = {
  id: string;
  phone: string;
  senderName: string;
  message: string;
  createdAt: string;
};

export default function WorkflowsPage() {
  const [wf, setWf] = useState<Workflow | null>(null);
  const [keywordsText, setKeywordsText] = useState("");
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"pdf" | "img" | null>(null);
  const [savedMsg, setSavedMsg] = useState("");
  const pdfRef = useRef<HTMLInputElement | null>(null);
  const imgRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/wa/workflow", { cache: "no-store" });
    const data = await res.json();
    if (data.workflow) {
      setWf(data.workflow);
      setKeywordsText((data.workflow.triggerKeywords || []).join(", "));
    }
    if (Array.isArray(data.enquiries)) setEnquiries(data.enquiries);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function uploadAsset(file: File, target: "pdf" | "img") {
    setUploading(target);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/wa/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setWf((prev) =>
        prev
          ? target === "pdf"
            ? { ...prev, option1PdfUrl: data.url, option1PdfName: data.fileName || file.name }
            : { ...prev, option2ImageUrl: data.url }
          : prev,
      );
    } finally {
      setUploading(null);
      if (pdfRef.current) pdfRef.current.value = "";
      if (imgRef.current) imgRef.current.value = "";
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!wf) return;
    setSaving(true);
    setSavedMsg("");
    try {
      const res = await fetch("/api/wa/workflow", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...wf, triggerKeywords: keywordsText }),
      });
      const data = await res.json();
      if (res.ok && data.workflow) {
        setWf(data.workflow);
        setKeywordsText((data.workflow.triggerKeywords || []).join(", "));
        setSavedMsg("Lead Magnet & Services workflow saved!");
      }
    } finally {
      setSaving(false);
    }
  }

  if (!wf) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Loading workflow…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
            Built-in Viral Workflow
          </span>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            Lead Magnet &amp; Services Bot
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Automatically deliver your free PDF guide, share services &amp; collab pricing, and capture call bookings on WhatsApp.
          </p>
        </div>
      </div>

      {savedMsg && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 size={14} /> {savedMsg}
        </div>
      )}

      {/* Visual Flow Overview */}
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          {
            step: "Step 1 · Trigger",
            title: "User texts Hi / Menu",
            desc: "Sends Nitesh Kushwaha Interactive Card with 3 Quick Reply buttons.",
          },
          {
            step: "Option 1 · Resources",
            title: "Free Articles & Guides",
            desc: "Sends Interactive Card with Visit Notion Resources button.",
          },
          {
            step: "Option 2 · Resume",
            title: "Resume PDF Document",
            desc: "Sends Nitesh-Kushwaha-Resume.pdf + Portfolio & Call buttons.",
          },
          {
            step: "Option 3 · Portfolio",
            title: "Portfolio & 30-Min Call",
            desc: "Sends niteshkushwaha.in + Cal.com link & captures enquiries.",
          },
        ].map((item) => (
          <div
            key={item.step}
            className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
              {item.step}
            </span>
            <p className="mt-1 text-xs font-bold text-slate-900">{item.title}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
              {item.desc}
            </p>
          </div>
        ))}
      </div>

      <form onSubmit={save} className="space-y-5">
        {/* Trigger & Welcome */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-sm font-bold text-slate-900">1. Trigger &amp; Welcome Menu</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Brand / Creator Name</span>
              <input
                type="text"
                value={wf.brandName}
                onChange={(e) => setWf({ ...wf, brandName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Trigger Keywords (comma separated)</span>
              <input
                type="text"
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                placeholder="hi, hello, free, guide, menu"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs font-semibold text-slate-700">
            <span>Welcome Menu Message</span>
            <textarea
              rows={5}
              value={wf.welcomeMessage}
              onChange={(e) => setWf({ ...wf, welcomeMessage: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </label>
        </section>

        {/* Option 1: Free Articles & Resources + Resume PDF */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileText size={16} className="text-emerald-600" />
              Option 1 — Free Articles &amp; Resources + Option 2 Resume PDF
            </h2>
            <input
              ref={pdfRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadAsset(f, "pdf");
              }}
            />
            <button
              type="button"
              disabled={uploading === "pdf"}
              onClick={() => pdfRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {uploading === "pdf" ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              Upload Resume PDF
            </button>
          </div>
          <input
            type="text"
            value={wf.option1ResourceUrl || ""}
            onChange={(e) => setWf({ ...wf, option1ResourceUrl: e.target.value })}
            placeholder="Free Resources URL (e.g. Notion page)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={wf.option1PdfUrl}
              onChange={(e) => setWf({ ...wf, option1PdfUrl: e.target.value })}
              placeholder="Resume PDF URL or uploaded path"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              value={wf.option1PdfName}
              onChange={(e) => setWf({ ...wf, option1PdfName: e.target.value })}
              placeholder="PDF Filename (e.g. Nitesh-Kushwaha-Resume.pdf)"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <textarea
            rows={2}
            value={wf.option1Caption}
            onChange={(e) => setWf({ ...wf, option1Caption: e.target.value })}
            placeholder="Message sent for Option 1 (Free Resources)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
        </section>

        {/* Option 2: Portfolio & Resume Follow-up */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ImageIcon size={16} className="text-emerald-600" />
              Option 2 — Portfolio Website &amp; Resume Card
            </h2>
            <input
              ref={imgRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadAsset(f, "img");
              }}
            />
            <button
              type="button"
              disabled={uploading === "img"}
              onClick={() => imgRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {uploading === "img" ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              Upload Cover Image (optional)
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={wf.option2PortfolioUrl || ""}
              onChange={(e) => setWf({ ...wf, option2PortfolioUrl: e.target.value })}
              placeholder="Portfolio URL (e.g. https://niteshkushwaha.in/)"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              value={wf.option2ImageUrl}
              onChange={(e) => setWf({ ...wf, option2ImageUrl: e.target.value })}
              placeholder="Optional image path or URL"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <textarea
            rows={4}
            value={wf.option2PricingText}
            onChange={(e) => setWf({ ...wf, option2PricingText: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
        </section>

        {/* Option 3: Book a Quick Call */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <PhoneCall size={16} className="text-emerald-600" />
            Option 3 — Book a Quick Call
          </h2>
          <input
            type="text"
            value={wf.option3BookingLink}
            onChange={(e) => setWf({ ...wf, option3BookingLink: e.target.value })}
            placeholder="Optional booking link (e.g. https://cal.com/yourname)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <textarea
              rows={3}
              value={wf.option3AskText}
              onChange={(e) => setWf({ ...wf, option3AskText: e.target.value })}
              placeholder="Message asking for Name & Requirement"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            <textarea
              rows={3}
              value={wf.option3ConfirmText}
              onChange={(e) => setWf({ ...wf, option3ConfirmText: e.target.value })}
              placeholder="Confirmation message after they reply"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            Save Workflow
          </button>
        </div>
      </form>

      {/* Captured Call Enquiries */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="text-sm font-bold text-slate-900">
          Recent Call Enquiries ({enquiries.length})
        </h2>
        {enquiries.length === 0 ? (
          <p className="text-xs text-slate-500">
            When someone replies to Option 3 with their details, they will appear right here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {enquiries.map((q) => (
              <div key={q.id} className="py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {q.senderName} (+{q.phone})
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(q.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-0.5 text-slate-600">{q.message}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
