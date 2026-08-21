import { Schema, model, type InferSchemaType } from "mongoose";

// One row per digest PDF generated for an email's "Download PDF" link.
// `token` is the sole access control - unauthenticated, unguessable
// (crypto-random), embedded directly in the email link since the
// recipient's mail client has no API key to send. The TTL index reclaims
// storage automatically once the link is no longer meant to work, so no
// separate cleanup job is needed (unlike ExecutionHistory's retention job).
const pdfDigestSchema = new Schema({
  token: { type: String, required: true, unique: true },
  filename: { type: String, required: true },
  data: { type: Buffer, required: true },
  expiresAt: { type: Date, required: true },
});

pdfDigestSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type PdfDigest = InferSchemaType<typeof pdfDigestSchema>;

export const PdfDigestModel = model("PdfDigest", pdfDigestSchema);
