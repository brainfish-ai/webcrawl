/**
 * Helpers for browser-side DOCX and PDF conversion to Markdown.
 */

function normalizeDocxTablesWithRegex(html: string): string {
  return html.replace(/<table([^>]*)>([\s\S]*?)<\/table>/gi, (_match, attrs: string, inner: string) => {
    const unwrapped = inner.replace(
      /<(td|th)([^>]*)>([\s\S]*?)<\/\1>/gi,
      (_cellMatch, tag: string, cellAttrs: string, cellBody: string) => {
        const cleanBody = cellBody
          .replace(/<\/p>\s*<p[^>]*>/gi, "<br>")
          .replace(/<\/?p[^>]*>/gi, "")
          .trim();
        return `<${tag}${cellAttrs}>${cleanBody}</${tag}>`;
      }
    );

    if (/<thead[\s>]/i.test(unwrapped)) {
      return `<table${attrs}>${unwrapped}</table>`;
    }

    const rows: string[] = [];
    const rowPattern = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let match: RegExpExecArray | null;
    while ((match = rowPattern.exec(unwrapped)) !== null) {
      rows.push(match[1] ?? "");
    }
    if (rows.length === 0) {
      return `<table${attrs}>${unwrapped}</table>`;
    }

    const headerCells = rows[0]!
      .replace(/<td(\s|>)/gi, "<th$1")
      .replace(/<\/td>/gi, "</th>");
    const bodyRows = rows
      .slice(1)
      .map((row) => `<tr>${row}</tr>`)
      .join("");

    return `<table${attrs}><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table>`;
  });
}

function unwrapCellParagraphsDom(doc: Document, cell: Element) {
  const directParagraphs = Array.from(cell.children).filter((child) => child.tagName === "P");
  if (directParagraphs.length > 0 && directParagraphs.length === cell.children.length) {
    const frag = doc.createDocumentFragment();
    directParagraphs.forEach((p, idx) => {
      if (idx > 0) frag.appendChild(doc.createElement("br"));
      while (p.firstChild) frag.appendChild(p.firstChild);
    });
    cell.replaceChildren(frag);
    return;
  }

  for (const p of Array.from(cell.querySelectorAll("p"))) {
    const frag = doc.createDocumentFragment();
    while (p.firstChild) frag.appendChild(p.firstChild);
    p.replaceWith(frag);
  }
}

/**
 * Mammoth emits DOCX tables without `<thead>` and wraps cell content in `<p>` tags,
 * which prevents turndown-plugin-gfm from converting them into GFM pipe tables.
 */
export function normalizeDocxHtmlForMarkdown(html: string): string {
  if (typeof DOMParser === "undefined") {
    return normalizeDocxTablesWithRegex(html);
  }

  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const table of Array.from(doc.querySelectorAll("table"))) {
    for (const cell of Array.from(table.querySelectorAll("td, th"))) {
      unwrapCellParagraphsDom(doc, cell);
    }

    if (!table.querySelector("thead")) {
      const firstRow = table.querySelector("tr");
      if (firstRow) {
        const thead = doc.createElement("thead");
        const headerRow = doc.createElement("tr");
        for (const cell of Array.from(firstRow.children)) {
          if (cell.tagName === "TD" || cell.tagName === "TH") {
            const th = doc.createElement("th");
            for (const attr of Array.from(cell.attributes)) {
              th.setAttribute(attr.name, attr.value);
            }
            while (cell.firstChild) th.appendChild(cell.firstChild);
            headerRow.appendChild(th);
          }
        }
        thead.appendChild(headerRow);
        firstRow.remove();

        let tbody = table.querySelector("tbody");
        if (!tbody) {
          tbody = doc.createElement("tbody");
          for (const row of Array.from(table.querySelectorAll(":scope > tr"))) {
            tbody.appendChild(row);
          }
          table.appendChild(tbody);
        }
        table.insertBefore(thead, table.firstChild);
      }
    }
  }

  return doc.body.innerHTML;
}

export interface PdfTextItemLike {
  str?: string;
  hasEOL?: boolean;
}

export function extractPdfPageText(items: readonly PdfTextItemLike[]): string {
  const chunks: string[] = [];
  for (const item of items) {
    const text = item.str ?? "";
    if (text) chunks.push(text);
    chunks.push(item.hasEOL ? "\n" : " ");
  }
  return chunks
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function formatPdfPagesMarkdown(
  pages: ReadonlyArray<{ pageNumber: number; text: string }>
): string {
  return pages
    .map(({ pageNumber, text }) => {
      const clean = text.trim();
      return clean ? `## Page ${pageNumber}\n\n${clean}` : `## Page ${pageNumber}`;
    })
    .join("\n\n");
}
