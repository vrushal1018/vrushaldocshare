import path from "path";
import crypto from "crypto";
import { marked } from "marked";
import mammoth from "mammoth";
import sanitizeHtml from "sanitize-html";

marked.setOptions({
  gfm: true,
  breaks: true,
});

export interface TocItem {
  id: string;
  text: string;
  level: number;
}

export interface ConvertedDoc {
  fileType: string;
  htmlContent: string;
  toc: TocItem[];
  wordCount: number;
  readingTime: number;
}

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat([
    "img", "h1", "h2", "h3", "h4", "h5", "h6",
    "figure", "figcaption", "table", "thead", "tbody", "tfoot",
    "tr", "th", "td", "pre", "code", "hr", "del", "input", "span", "div",
  ]),
  allowedAttributes: {
    "*": ["id", "class"],
    a: ["href", "name", "target", "rel"],
    img: ["src", "alt", "title", "width", "height"],
    input: ["type", "checked", "disabled"],
    th: ["align", "colspan", "rowspan"],
    td: ["align", "colspan", "rowspan"],
    code: ["class"],
  },
  allowedSchemes: ["http", "https", "mailto", "data"],
};

export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function slugify(text: string): string {
  const base = String(text || "document")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = crypto.randomBytes(2).toString("hex");
  return `${base || "doc"}-${suffix}`;
}

function stripTags(html: string): string {
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function extractTocAndAddIds(html: string): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  const used = new Map<string, number>();

  const updatedHtml = html.replace(
    /<(h[1-3])([^>]*)>([\s\S]*?)<\/\1>/gi,
    (match, tag: string, attrs: string, inner: string) => {
      const level = parseInt(tag[1], 10);
      const text = stripTags(inner);
      if (!text) return match;
      const baseId =
        text
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 48) || "section";
      const count = used.get(baseId) || 0;
      used.set(baseId, count + 1);
      const id = count === 0 ? baseId : `${baseId}-${count}`;

      toc.push({ id, text, level });
      const cleanedAttrs = attrs.replace(
        /\s*id\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
        ""
      );
      return `<${tag} id="${id}"${cleanedAttrs}>${inner}</${tag}>`;
    }
  );

  return { html: updatedHtml, toc };
}

function countWordsAndReadingTime(html: string): {
  wordCount: number;
  readingTime: number;
} {
  const text = stripTags(html);
  if (!text) return { wordCount: 0, readingTime: 1 };
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const readingTime = Math.max(1, Math.ceil(wordCount / 220));
  return { wordCount, readingTime };
}

function convertPlainTextToHtml(text: string): string {
  const lines = String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n");
  const out: string[] = [];
  let inUl = false;
  let inOl = false;
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      out.push(`<p>${paragraph.map((l) => escapeHtml(l)).join("<br>")}</p>`);
      paragraph = [];
    }
  };

  const closeLists = () => {
    if (inUl) {
      out.push("</ul>");
      inUl = false;
    }
    if (inOl) {
      out.push("</ol>");
      inOl = false;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      closeLists();
      continue;
    }
    if (/^(-{3,}|={3,}|\*{3,})$/.test(line)) {
      flushParagraph();
      closeLists();
      out.push("<hr>");
      continue;
    }
    const mdHeading = line.match(/^(#{1,3})\s+(.+)$/);
    if (mdHeading) {
      flushParagraph();
      closeLists();
      out.push(`<h${mdHeading[1].length}>${escapeHtml(mdHeading[2])}</h${mdHeading[1].length}>`);
      continue;
    }
    if (
      line.length >= 3 &&
      line.length <= 72 &&
      /^[A-Z0-9\s:&,\-/()]+$/.test(line) &&
      /[A-Z]{2,}/.test(line)
    ) {
      flushParagraph();
      closeLists();
      const titled = line.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
      out.push(`<h2>${escapeHtml(titled)}</h2>`);
      continue;
    }
    const ulMatch = line.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      if (inOl) { out.push("</ol>"); inOl = false; }
      if (!inUl) { out.push("<ul>"); inUl = true; }
      out.push(`<li>${escapeHtml(ulMatch[1])}</li>`);
      continue;
    }
    const olMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      if (inUl) { out.push("</ul>"); inUl = false; }
      if (!inOl) { out.push("<ol>"); inOl = true; }
      out.push(`<li>${escapeHtml(olMatch[1])}</li>`);
      continue;
    }
    closeLists();
    paragraph.push(line);
  }
  flushParagraph();
  closeLists();
  return out.join("\n");
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

function convertCsvToHtml(csvText: string): string {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) return "<p><em>Empty CSV file.</em></p>";
  const header = rows[0];
  const body = rows.slice(1);
  const thead = `<thead><tr>${header.map((c) => `<th>${escapeHtml(c.trim())}</th>`).join("")}</tr></thead>`;
  const tbody = `<tbody>${body
    .map((r) => `<tr>${header.map((_, idx) => `<td>${escapeHtml((r[idx] || "").trim())}</td>`).join("")}</tr>`)
    .join("")}</tbody>`;
  return `<p class="text-xs text-stone-500 mb-2 font-sans">${body.length} rows &middot; ${header.length} columns</p><div class="overflow-x-auto"><table>${thead}${tbody}</table></div>`;
}

export async function convertBuffer(params: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  storedFilename?: string | null;
}): Promise<ConvertedDoc> {
  const { buffer, originalName, mimeType, storedFilename } = params;
  const ext = path.extname(originalName || "").toLowerCase().replace(".", "");
  const publicUrl = storedFilename ? `/api/files/${encodeURIComponent(storedFilename)}` : null;

  if (
    ["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext) ||
    mimeType.startsWith("image/")
  ) {
    return {
      fileType: "image",
      htmlContent: `<figure class="my-4 text-center"><img src="${publicUrl}" alt="${escapeHtml(originalName)}" class="max-w-full mx-auto rounded-xl border border-stone-200" /><figcaption class="mt-2 text-xs text-stone-500 font-sans">${escapeHtml(originalName)}</figcaption></figure>`,
      toc: [],
      wordCount: 0,
      readingTime: 1,
    };
  }

  if (ext === "pdf" || mimeType === "application/pdf") {
    try {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const { text } = await extractText(pdf, { mergePages: false });
      const pages = Array.isArray(text) ? text : [String(text || "")];

      const pageBlocks = pages
        .map((pageText, idx) => {
          const cleaned = pageText.trim();
          if (!cleaned) return "";
          const formatted = convertPlainTextToHtml(cleaned);
          if (pages.length === 1) return formatted;
          return `<section class="pdf-page-block"><div class="pdf-page-label">Page ${idx + 1} of ${pages.length}</div>${formatted}</section>`;
        })
        .filter(Boolean)
        .join("\n");

      const sanitizedPdf = sanitizeHtml(
        pageBlocks || "<p><em>No selectable text found in this PDF. You can download the original file using the button at the top.</em></p>",
        SANITIZE_OPTIONS
      );
      const { html, toc } = extractTocAndAddIds(sanitizedPdf);
      const { wordCount, readingTime } = countWordsAndReadingTime(html);

      return {
        fileType: "pdf",
        htmlContent: html,
        toc,
        wordCount,
        readingTime,
      };
    } catch (err) {
      console.error("PDF text extraction failed:", err);
      return {
        fileType: "pdf",
        htmlContent: `<p><em>Could not extract readable text from this PDF automatically. Use the <strong>Original</strong> button in the top bar to download and view it.</em></p>`,
        toc: [],
        wordCount: 0,
        readingTime: 1,
      };
    }
  }

  let rawHtml = "";
  let fileType = ext || "txt";

  if (ext === "docx") {
    const result = await mammoth.convertToHtml({ buffer });
    rawHtml = result.value || "<p><em>No readable text found in document.</em></p>";
    fileType = "docx";
  } else if (ext === "md" || ext === "markdown") {
    rawHtml = await marked.parse(buffer.toString("utf8"));
    fileType = "md";
  } else if (ext === "csv") {
    rawHtml = convertCsvToHtml(buffer.toString("utf8"));
    fileType = "csv";
  } else if (ext === "json") {
    const content = buffer.toString("utf8");
    let formatted = content;
    try {
      formatted = JSON.stringify(JSON.parse(content), null, 2);
    } catch {
      // keep raw
    }
    rawHtml = `<pre><code class="language-json">${escapeHtml(formatted)}</code></pre>`;
    fileType = "json";
  } else if (ext === "html" || ext === "htm") {
    rawHtml = buffer.toString("utf8");
    fileType = "html";
  } else {
    rawHtml = convertPlainTextToHtml(buffer.toString("utf8"));
    fileType = "txt";
  }

  const sanitized = sanitizeHtml(rawHtml, SANITIZE_OPTIONS);
  const { html, toc } = extractTocAndAddIds(sanitized);
  const { wordCount, readingTime } = countWordsAndReadingTime(html);

  return { fileType, htmlContent: html, toc, wordCount, readingTime };
}

export async function convertRawText(params: {
  text: string;
  format: "markdown" | "text";
}): Promise<ConvertedDoc> {
  const rawHtml =
    params.format === "markdown"
      ? await marked.parse(params.text || "")
      : convertPlainTextToHtml(params.text || "");
  const sanitized = sanitizeHtml(rawHtml, SANITIZE_OPTIONS);
  const { html, toc } = extractTocAndAddIds(sanitized);
  const { wordCount, readingTime } = countWordsAndReadingTime(html);

  return {
    fileType: params.format === "markdown" ? "md" : "txt",
    htmlContent: html,
    toc,
    wordCount,
    readingTime,
  };
}

