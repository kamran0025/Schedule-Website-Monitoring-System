import { escapeHtml } from "../email/escapeHtml.js";
import { getBrowser } from "../render/browser.js";

export interface ArticlePdfInput {
  kind: "article";
  title: string;
  summary: string;
  sourceUrl: string;
  runDate: Date;
}

export interface ListingPdfItem {
  title: string;
  url: string;
  summary: string;
}

export interface ListingPdfInput {
  kind: "listing";
  indexUrl: string;
  items: ListingPdfItem[];
  totalNewCount: number;
  runDate: Date;
}

export type DigestPdfInput = ArticlePdfInput | ListingPdfInput;

// This builds the outer skeleton of the PDF page — like a blank page with the font, colors, and spacing already decided 
// (headings a certain size, links in blue, text spacing, etc.). 
// It leaves a hole in the middle (${bodyHtml}) for the actual content to be dropped into. Think of it as a pre-designed template/letterhead.

function pageShell(bodyHtml: string): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { font-family: Arial, sans-serif; color: #1a1a1a; padding: 32px; }
  h1 { font-size: 20px; margin-bottom: 4px; }
  .meta { color: #666; font-size: 12px; margin-bottom: 24px; }
  .item { margin-bottom: 20px; }
  .item a { color: #2563eb; font-weight: 600; text-decoration: none; word-break: break-all; }
  p { line-height: 1.5; }
</style>
</head>
<body>${bodyHtml}</body>
</html>`;
}

// This decides what the actual content of the PDF looks like,
// and it behaves differently depending on which "shape" of information came in
function buildBodyHtml(input: DigestPdfInput): string {
  const runDateText = input.runDate.toISOString();

// If it's a single article, it writes: a big heading (the title),
// a small gray line with the source link and date, and a paragraph with the summary.
  if (input.kind === "article") {
    return `
      <h1>${escapeHtml(input.title)}</h1>
      <div class="meta">${escapeHtml(input.sourceUrl)} &middot; ${runDateText}</div>
      <p>${escapeHtml(input.summary)}</p>
    `;
  }

  const rows = input.items
    .map(
      (item) => `
      <div class="item">
        <a href="${escapeHtml(item.url)}">${escapeHtml(item.title)}</a>
        <p>${escapeHtml(item.summary)}</p>
      </div>`,
    )
    .join("");
  const omitted = input.totalNewCount - input.items.length;
  const omittedNote =
    omitted > 0
      ? `<p>+ ${omitted} more new post${omitted === 1 ? "" : "s"} not shown here.</p>`
      : "";

  return `
    <h1>${input.totalNewCount} new post${input.totalNewCount === 1 ? "" : "s"}</h1>
    <div class="meta">${escapeHtml(input.indexUrl)} &middot; ${runDateText}</div>
    ${rows}
    ${omittedNote}
  `;
}

// Reuses the same pooled Puppeteer browsers as page rendering (browser.ts)
// rather than launching a dedicated instance just for PDF export.
export async function generateDigestPdf(input: DigestPdfInput): Promise<Buffer> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(pageShell(buildBodyHtml(input)), { waitUntil: "domcontentloaded" });
    const pdf = await page.pdf({
      format: "a4",
      printBackground: true,
      margin: { top: "20px", bottom: "20px", left: "20px", right: "20px" },
    });
    return Buffer.from(pdf);
  } finally {
    await page.close().catch(() => undefined);
  }
}
