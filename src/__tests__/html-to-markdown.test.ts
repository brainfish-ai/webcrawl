import { describe, it } from "node:test";
import assert from "node:assert";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";
import mammoth from "mammoth";
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow } from "docx";
import {
  extractPdfPageText,
  formatPdfPagesMarkdown,
  normalizeDocxHtmlForMarkdown,
} from "../tools/browser-convert.js";

describe("HTML to Markdown conversion", () => {
  it("converts basic HTML to Markdown", () => {
    const html = `<h1>Test Heading</h1>
<p>Paragraph with <strong>bold</strong> and <em>italic</em>.</p>
<ul><li>Item 1</li><li>Item 2</li></ul>`;

    const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });
    turndown.use(gfm);
    const markdown = turndown.turndown(html);

    assert(markdown.includes("# Test Heading"));
    assert(markdown.includes("**bold**"));
    assert(markdown.includes("_italic_") || markdown.includes("*italic*"));
    assert(markdown.includes("Item 1"));
    assert(markdown.length > 50);
  });

  it("converts tables to GFM tables", () => {
    const html = `<table><tr><th>Col A</th><th>Col B</th></tr><tr><td>Data 1</td><td>Data 2</td></tr></table>`;

    const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });
    turndown.use(gfm);
    const markdown = turndown.turndown(html);

    assert(markdown.includes("Col A"));
    assert(markdown.includes("Col B"));
    assert(markdown.includes("| --- | --- |"));
  });

  it("normalizes mammoth DOCX tables without thead into GFM pipe tables", () => {
    const mammothHtml =
      `<h1>Test Document Heading</h1>` +
      `<table><tr><td><p>Column A Header</p></td><td><p>Column B Header</p></td></tr>` +
      `<tr><td><p>Data 1</p><p>Line 2</p></td><td><p><strong>Data 2</strong></p></td></tr></table>`;

    const normalized = normalizeDocxHtmlForMarkdown(mammothHtml);
    const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });
    turndown.use(gfm);
    const markdown = turndown.turndown(normalized);

    assert(markdown.includes("# Test Document Heading"));
    assert(markdown.includes("| Column A Header | Column B Header |"));
    assert(markdown.includes("| --- | --- |"));
    assert(markdown.includes("**Data 2**"));
  });

  it("converts a real generated DOCX buffer with heading and table to GFM Markdown", async () => {
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({ text: "Test Document Heading", heading: HeadingLevel.HEADING_1 }),
            new Paragraph("Paragraph text in document."),
            new Table({
              rows: [
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph("Column A Header")] }),
                    new TableCell({ children: [new Paragraph("Column B Header")] }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph("Data Cell 1")] }),
                    new TableCell({ children: [new Paragraph("Data Cell 2")] }),
                  ],
                }),
              ],
            }),
          ],
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    const { value: rawHtml } = await mammoth.convertToHtml({ buffer });
    const normalized = normalizeDocxHtmlForMarkdown(rawHtml);
    const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });
    turndown.use(gfm);
    const markdown = turndown.turndown(normalized);

    assert(markdown.includes("# Test Document Heading"));
    assert(markdown.includes("| Column A Header | Column B Header |"));
    assert(markdown.includes("| --- | --- |"));
    assert(markdown.includes("| Data Cell 1 | Data Cell 2 |"));
  });

  it("normalizes DOCX tables that already wrap rows in tbody", () => {
    const mammothHtml =
      `<table><tbody><tr><td><p>H1</p></td><td><p>H2</p></td></tr>` +
      `<tr><td><p>V1</p></td><td><p>V2</p></td></tr></tbody></table>`;

    const normalized = normalizeDocxHtmlForMarkdown(mammothHtml);
    const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });
    turndown.use(gfm);
    const markdown = turndown.turndown(normalized);

    assert(markdown.includes("| H1 | H2 |"));
    assert(markdown.includes("| --- | --- |"));
    assert(markdown.includes("| V1 | V2 |"));
  });

  it("formats PDF page text directly into Markdown without escaping headings", () => {
    const text = extractPdfPageText([
      { str: "Attention Is All You Need", hasEOL: true },
      { str: "Abstract", hasEOL: true },
      { str: "The dominant sequence models", hasEOL: false },
      { str: "use recurrence.", hasEOL: true },
    ]);
    const markdown = formatPdfPagesMarkdown([{ pageNumber: 1, text }]);

    assert(markdown.startsWith("## Page 1\n\n"));
    assert(!markdown.includes("\\##"));
    assert(markdown.includes("Attention Is All You Need"));
    assert(markdown.includes("The dominant sequence models use recurrence."));
  });
});
