import fs from "node:fs";
import path from "node:path";
import makeWASocket, {
  Button,
  DisconnectReason,
  fetchLatestBaileysVersion,
  generateWAMessageFromContent,
  useMultiFileAuthState,
} from "@kaels/casileys";
import pino from "pino";
import QRCode from "qrcode";
import { AUTH_DIR, UPLOADS_DIR, addEnquiry, loadStore, saveStore } from "./store";
import type {
  InteractiveButton,
  SessionRecord,
  SessionStatus,
  TemplateKind,
} from "./types";

type WASocket = ReturnType<typeof makeWASocket>;

interface RuntimeSession {
  id: string;
  sock: WASocket | null;
  status: SessionStatus;
  phone: string | null;
  qrDataUrl: string | null;
  manuallyDisconnected: boolean;
}

const runtimes = new Map<string, RuntimeSession>();
const awaitingCallDetails = new Map<string, number>();
const logger = pino({ level: "silent" });

function toJid(phoneOrJid: string): string {
  const trimmed = phoneOrJid.trim();
  if (trimmed.includes("@")) return trimmed;
  const digits = trimmed.replace(/[^\d]/g, "");
  if (!digits) {
    throw new Error(
      "Enter a valid WhatsApp phone number with country code (e.g. 919876543210).",
    );
  }
  return `${digits}@s.whatsapp.net`;
}

function resolveMediaSource(mediaUrl: string): Buffer | { url: string } {
  const clean = mediaUrl.trim();
  if (clean.startsWith("/uploads/")) {
    const filename = path.basename(clean);
    const fullPath = path.join(UPLOADS_DIR, filename);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Uploaded file not found: ${filename}`);
    }
    return fs.readFileSync(fullPath);
  }
  if (/^https?:\/\//i.test(clean)) {
    return { url: clean };
  }
  throw new Error("Media must be an uploaded file or a valid http(s) URL.");
}

function extractIncomingText(msg: Record<string, unknown>): string {
  const m = msg.message as Record<string, unknown> | undefined;
  if (!m) return "";
  if (typeof m.conversation === "string") return m.conversation.trim();
  const ext = m.extendedTextMessage as { text?: string } | undefined;
  if (typeof ext?.text === "string") return ext.text.trim();
  const img = m.imageMessage as { caption?: string } | undefined;
  if (typeof img?.caption === "string") return img.caption.trim();
  const doc = m.documentMessage as { caption?: string } | undefined;
  if (typeof doc?.caption === "string") return doc.caption.trim();

  // Interactive Quick Reply button responses
  const btnResp = m.buttonsResponseMessage as
    | { selectedButtonId?: string; selectedDisplayText?: string }
    | undefined;
  if (btnResp?.selectedButtonId || btnResp?.selectedDisplayText) {
    return String(btnResp.selectedButtonId || btnResp.selectedDisplayText).trim();
  }
  const tplResp = m.templateButtonReplyMessage as
    | { selectedId?: string; selectedDisplayText?: string }
    | undefined;
  if (tplResp?.selectedId || tplResp?.selectedDisplayText) {
    return String(tplResp.selectedId || tplResp.selectedDisplayText).trim();
  }
  const nfm = (
    m.interactiveResponseMessage as
      | { nativeFlowResponseMessage?: { paramsJson?: string }; body?: { text?: string } }
      | undefined
  );
  if (nfm?.nativeFlowResponseMessage?.paramsJson) {
    try {
      const parsed = JSON.parse(nfm.nativeFlowResponseMessage.paramsJson) as {
        id?: string;
        display_text?: string;
      };
      if (parsed.id || parsed.display_text) {
        return String(parsed.id || parsed.display_text).trim();
      }
    } catch {}
  }
  if (typeof nfm?.body?.text === "string") return nfm.body.text.trim();

  return "";
}

export function listSessions(): SessionRecord[] {
  const data = loadStore();
  return data.sessions.map((s) => {
    const rt = runtimes.get(s.id);
    return {
      ...s,
      status: rt?.status ?? "disconnected",
      phone: rt?.phone ?? s.phone,
      qrDataUrl: rt?.qrDataUrl ?? null,
    };
  });
}

export async function connectSession(sessionId: string): Promise<SessionRecord> {
  const data = loadStore();
  const meta = data.sessions.find((s) => s.id === sessionId);
  if (!meta) throw new Error("Session not found.");

  const existing = runtimes.get(sessionId);
  if (
    existing?.sock &&
    (existing.status === "connected" ||
      existing.status === "connecting" ||
      existing.status === "qr")
  ) {
    return listSessions().find((s) => s.id === sessionId)!;
  }

  const rt: RuntimeSession = existing ?? {
    id: sessionId,
    sock: null,
    status: "connecting",
    phone: meta.phone,
    qrDataUrl: null,
    manuallyDisconnected: false,
  };
  rt.status = "connecting";
  rt.qrDataUrl = null;
  rt.manuallyDisconnected = false;
  runtimes.set(sessionId, rt);

  const authPath = path.join(AUTH_DIR, sessionId);
  fs.mkdirSync(authPath, { recursive: true });
  const { state, saveCreds } = await useMultiFileAuthState(authPath);
  const { version } = await fetchLatestBaileysVersion().catch(() => ({
    version: [2, 3000, 1015901307] as [number, number, number],
  }));

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false,
    browser: ["WA Brezix", "Chrome", "1.0.0"],
    syncFullHistory: false,
  });

  rt.sock = sock;
  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update: Record<string, any>) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      rt.status = "qr";
      rt.qrDataUrl = await QRCode.toDataURL(qr, { width: 320, margin: 2 }).catch(
        () => null,
      );
    }

    if (connection === "open") {
      rt.status = "connected";
      rt.qrDataUrl = null;
      const rawId = sock.user?.id || "";
      const phone = rawId.split(":")[0]?.split("@")[0] || null;
      rt.phone = phone;

      const store = loadStore();
      const target = store.sessions.find((s) => s.id === sessionId);
      if (target) {
        target.phone = phone;
        target.lastConnectedAt = new Date().toISOString();
        saveStore(store);
      }
    }

    if (connection === "close") {
      const code = (
        lastDisconnect?.error as { output?: { statusCode?: number } }
      )?.output?.statusCode;
      const loggedOut = code === DisconnectReason.loggedOut;
      rt.sock = null;
      rt.qrDataUrl = null;
      rt.status = "disconnected";

      if (loggedOut) {
        fs.rmSync(authPath, { recursive: true, force: true });
      } else if (!rt.manuallyDisconnected) {
        setTimeout(() => {
          void connectSession(sessionId).catch(() => {});
        }, 2500);
      }
    }
  });

  sock.ev.on(
    "messages.upsert",
    async ({
      messages,
      type,
    }: {
      messages: Array<Record<string, any>>;
      type: string;
    }) => {
    if (type !== "notify") return;
    for (const msg of messages) {
      try {
        if (msg.key.fromMe) continue;
        const jid = msg.key.remoteJid;
        if (!jid || jid.endsWith("@g.us") || jid === "status@broadcast") continue;

        const text = extractIncomingText(msg as unknown as Record<string, unknown>);
        if (!text) continue;

        const store = loadStore();
        const sessionMeta = store.sessions.find((s) => s.id === sessionId);
        if (
          !sessionMeta ||
          !sessionMeta.autoReply ||
          sessionMeta.workflowId !== "lead_magnet"
        ) {
          continue;
        }

        await handleLeadMagnetWorkflow(
          sock,
          sessionId,
          jid,
          msg.pushName || "Customer",
          text,
        );
      } catch {
        // Keep session alive
      }
    }
  });

  return listSessions().find((s) => s.id === sessionId)!;
}

export async function disconnectSession(
  sessionId: string,
  clearAuth = false,
): Promise<void> {
  const rt = runtimes.get(sessionId);
  if (rt) {
    rt.manuallyDisconnected = true;
    try {
      if (clearAuth) {
        await rt.sock?.logout(undefined).catch(() => {});
      } else {
        rt.sock?.end(undefined);
      }
    } catch {}
    rt.sock = null;
    rt.status = "disconnected";
    rt.qrDataUrl = null;
    if (clearAuth) rt.phone = null;
  }
  if (clearAuth) {
    fs.rmSync(path.join(AUTH_DIR, sessionId), { recursive: true, force: true });
  }
}

function mixedNativeFlowBizNode(): Record<string, any> {
  return {
    tag: "biz",
    attrs: {},
    content: [
      {
        tag: "interactive",
        attrs: { type: "native_flow", v: "1" },
        content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }],
      },
    ],
  };
}

async function sendInteractiveCard(
  sock: WASocket,
  jid: string,
  params: {
    text: string;
    footer?: string;
    mediaUrl?: string;
    buttons: InteractiveButton[];
  },
): Promise<void> {
  const validButtons = (params.buttons || [])
    .filter((b) => b.label?.trim())
    .slice(0, 3);

  // WhatsApp Desktop/Web rejects unofficial `cta_url` buttons inside interactiveMessage
  // ("This message couldn't load"), while `quick_reply` + image header works 100% across
  // Desktop, Web, iOS, and Android. Render URL buttons as clean clickable links in the body!
  const urlButtons = validButtons.filter((b) => b.type === "url" && b.value?.trim());
  const replyButtons = validButtons.filter((b) => b.type !== "url");

  const urlBlock = urlButtons
    .map((b) => {
      const url = b.value.trim().startsWith("http")
        ? b.value.trim()
        : `https://${b.value.trim()}`;
      return `🔗 *${b.label.trim()}:*\n${url}`;
    })
    .join("\n\n");

  const fullBody = [params.text.trim(), urlBlock].filter(Boolean).join("\n\n");

  // If there are no quick-reply buttons at all, send a crisp Image+Caption or Text message
  if (replyButtons.length === 0) {
    if (params.mediaUrl?.trim()) {
      const media = resolveMediaSource(params.mediaUrl);
      await sock.sendMessage(jid, { image: media, caption: fullBody });
    } else {
      await sock.sendMessage(jid, { text: fullBody });
    }
    return;
  }

  try {
    const builder = new Button(sock).setBody(fullBody);
    if (params.footer?.trim()) {
      builder.setFooter(params.footer.trim());
    }
    if (params.mediaUrl?.trim()) {
      const media = resolveMediaSource(params.mediaUrl);
      builder.setImage(Buffer.isBuffer(media) ? media : media.url);
    }

    for (let idx = 0; idx < replyButtons.length; idx++) {
      const btn = replyButtons[idx];
      builder.addReply(
        btn.label.trim().slice(0, 24),
        (btn.value || btn.label || `btn_${idx + 1}`).trim(),
      );
    }

    const card = await builder.toCard();
    if (card.header) {
      if (!card.header.title) delete card.header.title;
      if (!card.header.subtitle) delete card.header.subtitle;
      if (!params.mediaUrl?.trim()) delete card.header;
    }
    if (card.footer && !card.footer.text) delete card.footer;
    if (card.nativeFlowMessage) {
      card.nativeFlowMessage.messageVersion = 1;
      if (
        !card.nativeFlowMessage.messageParamsJson ||
        card.nativeFlowMessage.messageParamsJson === "{}"
      ) {
        delete card.nativeFlowMessage.messageParamsJson;
      }
    }

    const content: Record<string, any> = {
      messageContextInfo: {
        deviceListMetadata: {},
        deviceListMetadataVersion: 2,
      },
      interactiveMessage: card,
    };

    const msg = generateWAMessageFromContent(jid, content, {
      userJid: sock.user?.id || jid,
    });
    await (sock as unknown as Record<string, any>).relayMessage(
      msg.key.remoteJid || jid,
      msg.message,
      {
        messageId: msg.key.id,
        additionalNodes: [mixedNativeFlowBizNode()],
      },
    );
  } catch (err) {
    console.warn("[wa-brezix] Interactive card fallback:", err);
    const urlLines = validButtons
      .filter((b) => b.type === "url" && b.value.trim())
      .map((b) => `🔗 ${b.label}: ${b.value.trim()}`);
    const fallbackText = [params.text.trim(), ...urlLines, params.footer?.trim()]
      .filter(Boolean)
      .join("\n\n");
    if (params.mediaUrl?.trim()) {
      const media = resolveMediaSource(params.mediaUrl);
      await sock.sendMessage(jid, { image: media, caption: fallbackText });
    } else {
      await sock.sendMessage(jid, { text: fallbackText });
    }
  }
}

export async function sendBasicMessage(params: {
  sessionId: string;
  to: string;
  kind: TemplateKind;
  text?: string;
  footer?: string;
  mediaUrl?: string;
  fileName?: string;
  buttons?: InteractiveButton[];
}): Promise<void> {
  const rt = runtimes.get(params.sessionId);
  if (!rt?.sock || rt.status !== "connected") {
    throw new Error("WhatsApp session is not connected. Scan the QR code first.");
  }
  const jid = toJid(params.to);

  if (params.kind === "interactive") {
    const body = (params.text || "").trim();
    if (!body) throw new Error("Card message text is required.");
    await sendInteractiveCard(rt.sock, jid, {
      text: body,
      footer: params.footer,
      mediaUrl: params.mediaUrl,
      buttons: params.buttons || [],
    });
    return;
  }

  if (params.kind === "text") {
    const body = (params.text || "").trim();
    if (!body) throw new Error("Message text is required.");
    await rt.sock.sendMessage(jid, { text: body });
    return;
  }

  if (params.kind === "image") {
    if (!params.mediaUrl?.trim()) throw new Error("Image file or URL is required.");
    const media = resolveMediaSource(params.mediaUrl);
    await rt.sock.sendMessage(jid, {
      image: media,
      caption: (params.text || "").trim() || undefined,
    });
    return;
  }

  if (params.kind === "document") {
    if (!params.mediaUrl?.trim()) {
      throw new Error("PDF document file or URL is required.");
    }
    const media = resolveMediaSource(params.mediaUrl);
    const fileName =
      (params.fileName || "").trim() ||
      path.basename(params.mediaUrl.split("?")[0]) ||
      "document.pdf";
    await rt.sock.sendMessage(jid, {
      document: media,
      mimetype: "application/pdf",
      fileName: fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`,
      caption: (params.text || "").trim() || undefined,
    });
  }
}

async function handleLeadMagnetWorkflow(
  sock: WASocket,
  sessionId: string,
  jid: string,
  senderName: string,
  rawText: string,
): Promise<void> {
  const store = loadStore();
  const wf = store.workflow;
  const clean = rawText.trim().toLowerCase();
  const stateKey = `${sessionId}:${jid}`;
  const waitingTs = awaitingCallDetails.get(stateKey);
  const isWaitingForDetails = Boolean(
    waitingTs && Date.now() - waitingTs < 15 * 60 * 1000,
  );

  // Trigger keywords / menu reset -> Send Interactive Card with 3 Quick Reply buttons!
  const isTrigger = wf.triggerKeywords.some((kw) => {
    const k = kw.trim().toLowerCase();
    return (
      k &&
      (clean === k || clean.startsWith(`${k} `) || clean.includes(` ${k}`))
    );
  });

  if (isTrigger) {
    awaitingCallDetails.delete(stateKey);
    await sendInteractiveCard(sock, jid, {
      text: wf.welcomeMessage,
      footer: `${wf.brandName} · Tap a button or reply 1, 2, or 3`,
      mediaUrl: wf.welcomeImageUrl?.trim() || undefined,
      buttons: [
        { type: "reply", label: "📚 Free Resources", value: "1" },
        { type: "reply", label: "📄 Download Resume", value: "2" },
        { type: "reply", label: "🌐 Portfolio & Call", value: "3" },
      ],
    });
    return;
  }

  // Option 1: Free Articles & Resources (Notion link + Quick Replies)
  if (
    clean === "1" ||
    clean.includes("free resources") ||
    /\b(article|articles|notion|resource|resources|guide|free)\b/.test(clean)
  ) {
    awaitingCallDetails.delete(stateKey);
    const buttons: InteractiveButton[] = [];
    if (wf.option1ResourceUrl?.trim()) {
      buttons.push({
        type: "url",
        label: "📚 Open Free Resources",
        value: wf.option1ResourceUrl.trim(),
      });
    }
    buttons.push(
      { type: "reply", label: "📄 Download Resume", value: "2" },
      { type: "reply", label: "🌐 Portfolio & Call", value: "3" },
    );
    await sendInteractiveCard(sock, jid, {
      text: wf.option1Caption,
      footer: `${wf.brandName} · Reply "menu" anytime`,
      mediaUrl: wf.option1ImageUrl?.trim() || undefined,
      buttons: buttons.slice(0, 3),
    });
    return;
  }

  // Option 2: Download Resume PDF Document + Portfolio / Booking Card
  if (
    clean === "2" ||
    clean.includes("download resume") ||
    /\b(resume|cv|pdf|brochure)\b/.test(clean)
  ) {
    awaitingCallDetails.delete(stateKey);
    if (wf.option1PdfUrl.trim()) {
      try {
        await sendBasicMessage({
          sessionId,
          to: jid,
          kind: "document",
          mediaUrl: wf.option1PdfUrl,
          fileName: wf.option1PdfName || "Nitesh-Kushwaha-Resume.pdf",
          text: `📄 *${wf.brandName} — Resume*`,
        });
      } catch {
        await sock.sendMessage(jid, {
          text: `📄 *${wf.brandName} — Resume*\nDownload here: https://drive.google.com/file/d/1FlWETo40kcTlrjfcku51u2syjFYc_Tnp/view?usp=drive_link`,
        });
      }
    }
    const buttons: InteractiveButton[] = [];
    if (wf.option2PortfolioUrl?.trim()) {
      buttons.push({
        type: "url",
        label: "🌐 Visit Portfolio",
        value: wf.option2PortfolioUrl.trim(),
      });
    }
    if (wf.option3BookingLink?.trim()) {
      buttons.push({
        type: "url",
        label: "📅 Book 30-Min Call",
        value: wf.option3BookingLink.trim(),
      });
    }
    buttons.push({ type: "reply", label: "📚 Free Resources", value: "1" });
    await sendInteractiveCard(sock, jid, {
      text: wf.option2PricingText,
      footer: `${wf.brandName} · Reply "menu" anytime`,
      mediaUrl: wf.option2ImageUrl.trim() || undefined,
      buttons: buttons.slice(0, 3),
    });
    return;
  }

  // Option 3: Portfolio & Book a 30-Min Call
  if (
    clean === "3" ||
    clean.includes("portfolio") ||
    /\b(call|book|meeting|appointment|talk|website)\b/.test(clean)
  ) {
    awaitingCallDetails.set(stateKey, Date.now());
    const buttons: InteractiveButton[] = [];
    if (wf.option2PortfolioUrl?.trim()) {
      buttons.push({
        type: "url",
        label: "🌐 Visit Portfolio",
        value: wf.option2PortfolioUrl.trim(),
      });
    }
    if (wf.option3BookingLink?.trim()) {
      buttons.push({
        type: "url",
        label: "📅 Book 30-Min Call",
        value: wf.option3BookingLink.trim(),
      });
    }
    buttons.push({ type: "reply", label: "📄 Download Resume", value: "2" });
    await sendInteractiveCard(sock, jid, {
      text: wf.option3AskText,
      footer: "Tap a link above or reply with your Name & Requirement",
      mediaUrl: wf.option2ImageUrl?.trim() || undefined,
      buttons: buttons.slice(0, 3),
    });
    return;
  }

  // Capture details if user previously chose Option 3
  if (isWaitingForDetails) {
    awaitingCallDetails.delete(stateKey);
    const phone = jid.split("@")[0] || jid;
    addEnquiry({
      sessionId,
      phone,
      senderName,
      message: rawText.trim(),
    });
    await sock.sendMessage(jid, { text: wf.option3ConfirmText });
  }
}

export function restoreSavedSessions(): void {
  const data = loadStore();
  for (const s of data.sessions) {
    const authPath = path.join(AUTH_DIR, s.id, "creds.json");
    if (fs.existsSync(authPath)) {
      void connectSession(s.id).catch(() => {});
    }
  }
}
