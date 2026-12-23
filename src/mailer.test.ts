import { describe, expect, test } from "bun:test";

import { validateContactFormData } from "./contact-form";
import { contactMessage, referralLabels } from "./mailer";

import type { ContactFormData, Referral } from "./mailer";
import type { OriginConfig } from "./config";

const origin: OriginConfig = {
  name: "Example Site",
  toEmail: "info@example.com",
  smtp: {
    host: "mail.example.com",
    port: 587,
    secure: false,
    user: "forms@example.com",
    pass: "secret",
    fromEmail: "forms@example.com",
    fromName: "Forms",
  },
};
const base: ContactFormData = {
  name: "Example Visitor",
  email: "visitor@example.com",
  message: "Hello",
};

describe("referral", () => {
  test("every allowed answer is accepted and stands in the mail", () => {
    for (const key of Object.keys(referralLabels) as Referral[]) {
      const data = { ...base, referral: key };
      expect(validateContactFormData(data)).toBe(true);
      const line = `Gefunden über: ${referralLabels[key]}`;
      const mail = contactMessage(data, origin);
      expect(mail.text).toContain(`${line}\n\nHello`);
      expect(mail.html).toContain(`<p>${line}</p>`);
    }
  });

  test("any other value is rejected", () => {
    for (const referral of [
      "",
      "Suchmaschine",
      "toString",
      "__proto__",
      "<b>x</b>",
      1,
      null,
      ["linkedin"],
    ]) {
      expect(validateContactFormData({ ...base, referral })).toBe(false);
    }
  });

  test("without an answer the mail stays as it was", () => {
    expect(validateContactFormData(base)).toBe(true);
    const mail = contactMessage(base, origin);
    expect(mail.text).toBe(
      "From: Example Visitor <visitor@example.com>\n\nVia Example Site\n\nHello",
    );
    expect(mail.html).not.toContain("Gefunden");
  });
});
