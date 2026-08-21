import { randomBytes } from "node:crypto";

import { env } from "../config/env.js";
import { PdfDigestModel } from "../models/pdfDigest.model.js";

const DAY_MS = 24 * 60 * 60 * 1000;

// Stores the rendered PDF under an unguessable token and returns the full
// URL to fetch it (see routes/pdf.routes.ts) - the token itself is the
// access control, since the email recipient's mail client has no API key.
export async function createPdfDownloadLink(data: Buffer, filename: string): Promise<string> {
  const token = randomBytes(24).toString("hex");
  await PdfDigestModel.create({
    token,
    filename,
    data,
    expiresAt: new Date(Date.now() + env.pdfLinkRetentionDays * DAY_MS),
  });
  return new URL(`/api/pdf/${token}`, env.publicBaseUrl).toString();
}
