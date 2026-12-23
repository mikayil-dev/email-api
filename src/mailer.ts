import nodemailer from "nodemailer";

import type { SendMailOptions, Transporter } from "nodemailer";
import type { OriginConfig, SmtpConfig } from "./config";

export interface ContactFormData {
  email: string;
  name: string;
  message: string;
  phone?: string;
  website?: string;
  kind?: ContactFormKind;
  referral?: Referral;
}

export const contactFormKinds = ["contact", "feedback"] as const;
export type ContactFormKind = (typeof contactFormKinds)[number];

// How a visitor found the site, as the form of wagenbuddy.de asks it. The mail
// carries the label of this list, never text from the request.
export const referralLabels = {
  suchmaschine: "Suchmaschine",
  linkedin: "LinkedIn",
  ratgeber: "Ratgeber auf wagenbuddy.de",
  empfehlung: "Empfehlung",
  "ki-assistent": "KI-Assistent",
  sonstiges: "Sonstiges",
} as const;
export type Referral = keyof typeof referralLabels;

const subjectTags: Record<ContactFormKind, string> = {
  contact: "Contact",
  feedback: "Feedback",
};

const transports = new Map<string, Transporter>();

function transportKey(smtp: SmtpConfig): string {
  return `${smtp.host}:${smtp.port}:${smtp.secure}:${smtp.user}`;
}

function getTransport(smtp: SmtpConfig): Transporter {
  const key = transportKey(smtp);
  const existing = transports.get(key);
  if (existing) return existing;
  const transport = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: { user: smtp.user, pass: smtp.pass },
    pool: true,
    maxConnections: 3,
    maxMessages: 100,
  });
  transports.set(key, transport);
  return transport;
}

export function contactMessage(
  data: ContactFormData,
  originConfig: OriginConfig,
): SendMailOptions {
  const { email, name, message, phone, kind = "contact", referral } = data;
  const { toEmail, smtp } = originConfig;
  const found = referral ? `Gefunden über: ${referralLabels[referral]}` : "";
  const originName = originConfig.name;

  return {
    from: { name: smtp.fromName, address: smtp.fromEmail },
    replyTo: { name, address: email },
    to: toEmail,
    subject: `[${subjectTags[kind]}] ${originName} — ${name}`,
    text: `From: ${name} <${email}>${phone ? ` <${phone}>` : ""}\n\nVia ${originName}\n\n${found ? `${found}\n\n` : ""}${message}`,
    html: `
      <p><strong>From:</strong> ${escapeHtml(name)} — ${escapeHtml(email)}${phone ? ` — ${escapeHtml(phone)}` : ""}</p>
      <p><strong>Via:</strong> ${escapeHtml(originName)}</p>
      ${found ? `<p>${escapeHtml(found)}</p>` : ""}
      <hr>
      <p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>
    `.trim(),
  };
}

export async function sendContactEmail(
  data: ContactFormData,
  originConfig: OriginConfig,
): Promise<void> {
  await getTransport(originConfig.smtp).sendMail(
    contactMessage(data, originConfig),
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
