import cors from "cors";
import express from "express";
import fs from "node:fs";
import multer from "multer";
import path from "node:path";
import { UPLOADS_DIR, loadStore, saveStore } from "./store";
import {
  connectSession,
  disconnectSession,
  listSessions,
  restoreSavedSessions,
  sendBasicMessage,
} from "./whatsapp";
import type { TemplateKind, WorkflowId } from "./types";

const app = express();
const PORT = Number(process.env.ENGINE_PORT || 4100);

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use("/uploads", express.static(UPLOADS_DIR));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-60);
    cb(null, `${Date.now()}-${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "wa-brezix-engine" });
});

// ── Sessions ─────────────────────────────────────────────────────────────────
app.get("/api/sessions", (_req, res) => {
  res.json({ sessions: listSessions() });
});

app.post("/api/sessions", async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    if (!name) {
      res.status(400).json({ error: "Enter a session name." });
      return;
    }
    const store = loadStore();
    const id = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    store.sessions.unshift({
      id,
      name,
      phone: null,
      autoReply: true,
      workflowId: "lead_magnet",
      createdAt: new Date().toISOString(),
      lastConnectedAt: null,
    });
    saveStore(store);
    const session = await connectSession(id);
    res.status(201).json({ session });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Could not create session." });
  }
});

app.post("/api/sessions/:id/connect", async (req, res) => {
  try {
    const session = await connectSession(req.params.id);
    res.json({ session });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Could not connect session." });
  }
});

app.post("/api/sessions/:id/disconnect", async (req, res) => {
  try {
    const clearAuth = Boolean(req.body?.logout);
    await disconnectSession(req.params.id, clearAuth);
    res.json({ ok: true, sessions: listSessions() });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Could not disconnect session." });
  }
});

app.patch("/api/sessions/:id", (req, res) => {
  const store = loadStore();
  const target = store.sessions.find((s) => s.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: "Session not found." });
    return;
  }
  if (typeof req.body?.autoReply === "boolean") {
    target.autoReply = req.body.autoReply;
  }
  if (req.body?.workflowId === "none" || req.body?.workflowId === "lead_magnet") {
    target.workflowId = req.body.workflowId as WorkflowId;
  }
  if (typeof req.body?.name === "string" && req.body.name.trim()) {
    target.name = req.body.name.trim();
  }
  saveStore(store);
  res.json({ session: listSessions().find((s) => s.id === req.params.id) });
});

app.delete("/api/sessions/:id", async (req, res) => {
  await disconnectSession(req.params.id, true);
  const store = loadStore();
  store.sessions = store.sessions.filter((s) => s.id !== req.params.id);
  saveStore(store);
  res.json({ ok: true });
});

// ── Templates & Quick Send ───────────────────────────────────────────────────
app.get("/api/templates", (_req, res) => {
  const store = loadStore();
  res.json({ templates: store.templates });
});

app.post("/api/templates", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const kind = (req.body?.kind || "text") as TemplateKind;
  const body = String(req.body?.body || "").trim();
  const footer = String(req.body?.footer || "").trim() || undefined;
  const mediaUrl = String(req.body?.mediaUrl || "").trim() || undefined;
  const fileName = String(req.body?.fileName || "").trim() || undefined;
  const buttons = Array.isArray(req.body?.buttons)
    ? req.body.buttons
        .filter((b: { label?: string }) => b && String(b.label || "").trim())
        .slice(0, 3)
        .map((b: { type?: string; label?: string; value?: string }) => ({
          type: b.type === "url" ? ("url" as const) : ("reply" as const),
          label: String(b.label || "").trim(),
          value: String(b.value || "").trim(),
        }))
    : undefined;

  if (!name) {
    res.status(400).json({ error: "Template name is required." });
    return;
  }
  if (!["text", "image", "document", "interactive"].includes(kind)) {
    res.status(400).json({ error: "Only text, image, document, and interactive card templates are supported." });
    return;
  }
  if ((kind === "text" || kind === "interactive") && !body) {
    res.status(400).json({ error: "Message text is required." });
    return;
  }
  if ((kind === "image" || kind === "document") && !mediaUrl) {
    res.status(400).json({ error: "Upload a file or provide a media URL." });
    return;
  }

  const store = loadStore();
  const tpl = {
    id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    kind,
    body,
    footer,
    mediaUrl,
    fileName,
    buttons,
    createdAt: new Date().toISOString(),
  };
  store.templates.unshift(tpl);
  saveStore(store);
  res.status(201).json({ template: tpl });
});

app.delete("/api/templates/:id", (req, res) => {
  const store = loadStore();
  store.templates = store.templates.filter((t) => t.id !== req.params.id);
  saveStore(store);
  res.json({ ok: true });
});

app.post("/api/send", async (req, res) => {
  try {
    const sessionId = String(req.body?.sessionId || "").trim();
    const to = String(req.body?.to || "").trim();
    const kind = (req.body?.kind || "text") as TemplateKind;
    const text = String(req.body?.text || "");
    const footer = String(req.body?.footer || "");
    const mediaUrl = String(req.body?.mediaUrl || "");
    const fileName = String(req.body?.fileName || "");
    const buttons = Array.isArray(req.body?.buttons) ? req.body.buttons : [];

    if (!sessionId) {
      res.status(400).json({ error: "Select a connected session first." });
      return;
    }
    if (!["text", "image", "document", "interactive"].includes(kind)) {
      res.status(400).json({ error: "Unsupported message type." });
      return;
    }

    await sendBasicMessage({
      sessionId,
      to,
      kind,
      text,
      footer,
      mediaUrl,
      fileName,
      buttons,
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Could not send message." });
  }
});

// ── Lead Magnet Workflow & Captured Enquiries ────────────────────────────────
app.get("/api/workflow", (_req, res) => {
  const store = loadStore();
  res.json({ workflow: store.workflow, enquiries: store.enquiries });
});

app.put("/api/workflow", (req, res) => {
  const store = loadStore();
  const body = req.body || {};
  const keywords = Array.isArray(body.triggerKeywords)
    ? body.triggerKeywords.map((k: unknown) => String(k || "").trim().toLowerCase()).filter(Boolean)
    : typeof body.triggerKeywords === "string"
      ? body.triggerKeywords.split(",").map((k: string) => k.trim().toLowerCase()).filter(Boolean)
      : store.workflow.triggerKeywords;

  store.workflow = {
    ...store.workflow,
    brandName: String(body.brandName ?? store.workflow.brandName).trim() || store.workflow.brandName,
    triggerKeywords: keywords.length ? keywords : ["hi", "hello"],
    welcomeMessage: String(body.welcomeMessage ?? store.workflow.welcomeMessage),
    welcomeImageUrl: String(body.welcomeImageUrl ?? store.workflow.welcomeImageUrl ?? "").trim(),
    option1Label: String(body.option1Label ?? store.workflow.option1Label),
    option1Caption: String(body.option1Caption ?? store.workflow.option1Caption),
    option1ImageUrl: String(body.option1ImageUrl ?? store.workflow.option1ImageUrl ?? "").trim(),
    option1ResourceUrl: String(body.option1ResourceUrl ?? store.workflow.option1ResourceUrl).trim(),
    option1PdfUrl: String(body.option1PdfUrl ?? store.workflow.option1PdfUrl).trim(),
    option1PdfName: String(body.option1PdfName ?? store.workflow.option1PdfName).trim() || "Nitesh-Kushwaha-Resume.pdf",
    option2Label: String(body.option2Label ?? store.workflow.option2Label),
    option2PricingText: String(body.option2PricingText ?? store.workflow.option2PricingText),
    option2ImageUrl: String(body.option2ImageUrl ?? store.workflow.option2ImageUrl).trim(),
    option2PortfolioUrl: String(body.option2PortfolioUrl ?? store.workflow.option2PortfolioUrl).trim(),
    option3Label: String(body.option3Label ?? store.workflow.option3Label),
    option3AskText: String(body.option3AskText ?? store.workflow.option3AskText),
    option3BookingLink: String(body.option3BookingLink ?? store.workflow.option3BookingLink).trim(),
    option3ConfirmText: String(body.option3ConfirmText ?? store.workflow.option3ConfirmText),
  };
  saveStore(store);
  res.json({ workflow: store.workflow });
});

// ── File Upload (Images & PDFs) ──────────────────────────────────────────────
app.post("/api/upload", upload.single("file"), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded." });
    return;
  }
  const ext = path.extname(req.file.originalname).toLowerCase();
  if (![".pdf", ".png", ".jpg", ".jpeg", ".webp"].includes(ext)) {
    fs.rmSync(req.file.path, { force: true });
    res.status(400).json({ error: "Only PDF, PNG, JPG, and WEBP files are allowed." });
    return;
  }
  res.json({
    ok: true,
    url: `/uploads/${req.file.filename}`,
    fileName: req.file.originalname,
  });
});

app.listen(PORT, () => {
  console.log(`[wa-brezix] WhatsApp engine running on http://127.0.0.1:${PORT}`);
  restoreSavedSessions();
});
