import emailjs, { EmailJSResponseStatus } from "@emailjs/nodejs";

import { env } from "../config/env.js";

// Thrown for failures a retry can't fix: bad service/template ID, a
// recipient EmailJS itself refused, or malformed template params. The
// worker treats this as permanent. Anything else (network error, 5xx,
// EmailJS rate limiting) is left to bubble up so BullMQ's retry/backoff
// (Phase 6) gets a chance at it.
export class EmailDeliveryError extends Error {}

// Shared by both single-article digests (below) and listing digests
// (listingDigestEmail.ts) - both just fill in the same dashboard-managed
// EmailJS template with different values.
export async function sendTemplateEmail(templateParams: Record<string, string>): Promise<void> {
  try {
    await emailjs.send(env.emailjsServiceId, env.emailjsTemplateId, templateParams, {
      publicKey: env.emailjsPublicKey,
      privateKey: env.emailjsPrivateKey,
    });
  } catch (error) {
    // Missing service/public/template ID rejects with a plain string, not
    // an Error - always a configuration problem, never transient.
    if (typeof error === "string") {
      throw new EmailDeliveryError(error);
    }
    if (error instanceof EmailJSResponseStatus) {
      if (error.status === 429 || error.status >= 500) {
        throw new Error(`EmailJS delivery failed (${error.status}): ${error.text}`, { cause: error });
      }
      throw new EmailDeliveryError(`EmailJS rejected the digest (${error.status}): ${error.text}`);
    }
    throw error;
  }
}

export interface DigestEmailInput {
  toEmail: string;
  title: string;
  summary: string;
  sourceUrl: string;
  runDate: Date;
  // When set, the email links to a generated PDF (see pdf/generateDigestPdf.ts)
  // instead of embedding the summary text inline.
  pdfUrl?: string;
}

function buildTemplateParams(input: DigestEmailInput): Record<string, string> {
  const title = input.title || input.sourceUrl;
  const summary = input.pdfUrl
    ? `<p>An update is ready for this page.</p><p><a href="${input.pdfUrl}" style="color:#2563eb;font-weight:600;text-decoration:none;">Download the full summary (PDF)</a></p>`
    : input.summary;
  return {
    to_email: input.toEmail,
    subject: `Update: ${title}`,
    title,
    summary,
    source_url: input.sourceUrl,
    run_date: input.runDate.toISOString(),
  };
}

export async function sendDigestEmail(input: DigestEmailInput): Promise<void> {
  await sendTemplateEmail(buildTemplateParams(input));
}
