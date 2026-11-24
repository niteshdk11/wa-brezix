import fs from "node:fs";
import path from "node:path";
import type {
  CapturedEnquiry,
  LeadMagnetWorkflowConfig,
  StoreData,
  TemplateRecord,
} from "./types";

export const DATA_DIR = path.resolve(process.cwd(), "data");
export const AUTH_DIR = path.join(DATA_DIR, "auth");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
const STORE_FILE = path.join(DATA_DIR, "store.json");

export const DEFAULT_WORKFLOW: LeadMagnetWorkflowConfig = {
  id: "lead_magnet",
  name: "Nitesh Kushwaha — Lead Magnet & Portfolio Bot",
  brandName: "Nitesh Kushwaha",
  triggerKeywords: [
    "hi",
    "hello",
    "hey",
    "free",
    "guide",
    "resource",
    "resources",
    "resume",
    "portfolio",
    "menu",
    "info",
  ],
  welcomeMessage:
    "Hey! Welcome to *Nitesh Kushwaha*'s WhatsApp Assistant.\n\nChoose what you'd like right now (tap a button or reply 1, 2, or 3):\n\n*1* — Free Articles & Resources\n*2* — Download Resume (PDF)\n*3* — Portfolio & Book a 30-Min Call",
  welcomeImageUrl: "/uploads/nitesh-welcome-banner.jpg",
  option1Label: "Free Articles & Resources",
  option1Caption:
    "*Free Articles & Resources by Nitesh Kushwaha*\n\nAccess all guides, automation templates, and notes here. Tap below to open:",
  option1ImageUrl: "/uploads/nitesh-welcome-banner.jpg",
  option1ResourceUrl:
    "https://app.notion.com/p/Articles-Resources-by-Nitesh-Kushwaha-444f113f58fb80fb8a88ead1df75393a?source=copy_link",
  option1PdfUrl:
    "https://drive.google.com/uc?export=download&id=1FlWETo40kcTlrjfcku51u2syjFYc_Tnp",
  option1PdfName: "Nitesh-Kushwaha-Resume.pdf",
  option2Label: "Download Resume (PDF)",
  option2PricingText:
    "*Nitesh Kushwaha — Resume & Portfolio*\n\nHere is my latest resume PDF. You can also explore my live projects & work on my website or book a 30-min call below!",
  option2ImageUrl: "/uploads/nitesh-portfolio-banner.jpg",
  option2PortfolioUrl: "https://niteshkushwaha.in/",
  option3Label: "Portfolio & Book Call",
  option3AskText:
    "*Explore Portfolio or Book a 30-Min Call*\n\nTap below to check out my portfolio or schedule a 30-min call directly. You can also reply here with your *Name & Requirement*!",
  option3BookingLink: "https://cal.com/nitesh-kushwaha-enf9qh/30min",
  option3ConfirmText:
    "Thanks for sharing your details! Nitesh will get back to you shortly. Reply *menu* anytime to explore again.",
};

const DEFAULT_TEMPLATES: TemplateRecord[] = [
  {
    id: "tpl-welcome",
    name: "Quick Welcome",
    kind: "text",
    body: "Hi! Thanks for reaching out. Let me know how we can help you today.",
    createdAt: new Date().toISOString(),
  },
];

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export function loadStore(): StoreData {
  ensureDirs();
  if (!fs.existsSync(STORE_FILE)) {
    const initial: StoreData = {
      sessions: [],
      templates: DEFAULT_TEMPLATES,
      workflow: DEFAULT_WORKFLOW,
      enquiries: [],
    };
    saveStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      templates: Array.isArray(parsed.templates)
        ? parsed.templates
        : DEFAULT_TEMPLATES,
      workflow: {
        ...DEFAULT_WORKFLOW,
        ...(parsed.workflow || {}),
      },
      enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
    };
  } catch {
    return {
      sessions: [],
      templates: DEFAULT_TEMPLATES,
      workflow: DEFAULT_WORKFLOW,
      enquiries: [],
    };
  }
}

export function saveStore(data: StoreData): void {
  ensureDirs();
  const tmp = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, STORE_FILE);
}

export function addEnquiry(entry: Omit<CapturedEnquiry, "id" | "createdAt">): CapturedEnquiry {
  const data = loadStore();
  const created: CapturedEnquiry = {
    ...entry,
    id: `enq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  data.enquiries = [created, ...data.enquiries].slice(0, 100);
  saveStore(data);
  return created;
}
