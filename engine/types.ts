export type SessionStatus = "disconnected" | "connecting" | "qr" | "connected";

export type WorkflowId = "none" | "lead_magnet";

export interface SessionRecord {
  id: string;
  name: string;
  status: SessionStatus;
  phone: string | null;
  qrDataUrl: string | null;
  autoReply: boolean;
  workflowId: WorkflowId;
  createdAt: string;
  lastConnectedAt: string | null;
}

export type TemplateKind = "text" | "image" | "document" | "interactive";

export interface InteractiveButton {
  type: "reply" | "url";
  label: string;
  /** For reply: button ID / text; for url: https://... */
  value: string;
}

export interface TemplateRecord {
  id: string;
  name: string;
  kind: TemplateKind;
  body: string;
  footer?: string;
  mediaUrl?: string;
  fileName?: string;
  buttons?: InteractiveButton[];
  createdAt: string;
}

export interface LeadMagnetWorkflowConfig {
  id: "lead_magnet";
  name: string;
  brandName: string;
  triggerKeywords: string[];
  welcomeMessage: string;
  welcomeImageUrl?: string;
  option1Label: string;
  option1Caption: string;
  option1ImageUrl?: string;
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
}

export interface CapturedEnquiry {
  id: string;
  sessionId: string;
  phone: string;
  senderName: string;
  message: string;
  createdAt: string;
}

export interface StoreData {
  sessions: Array<Omit<SessionRecord, "status" | "qrDataUrl">>;
  templates: TemplateRecord[];
  workflow: LeadMagnetWorkflowConfig;
  enquiries: CapturedEnquiry[];
}
