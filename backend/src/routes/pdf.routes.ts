import { Router } from "express";

import { PdfDigestModel } from "../models/pdfDigest.model.js";

// Deliberately unauthenticated (no requireApiKey) - the recipient opens
// this link straight from their email client, which has no API key to
// send. The random token is the access control instead.
export const pdfRouter = Router();

pdfRouter.get("/:token", async (req, res) => {
  const doc = await PdfDigestModel.findOne({ token: req.params.token });
  if (!doc || doc.expiresAt.getTime() <= Date.now()) {
    res.status(404).json({ error: "This PDF link has expired or does not exist" });
    return;
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${doc.filename}"`);
  res.send(doc.data);
});
