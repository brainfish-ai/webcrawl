interface ResultText {
  title?: string;
  section?: string;
  path?: string;
  snippet?: string;
}

const BLOCK_FRONTMATTER = /^\s*---\s*\n[\s\S]*?\n---\s*(\n|$)/;
const INLINE_FRONTMATTER = /^\s*---\s+[\s\S]*?\s---(\s+|$)/;

/** Remove a YAML frontmatter block, whether it kept its newlines or was flattened onto one line. */
export function stripYAMLFrontmatter(text: string): string {
  if (!text) return '';
  let out = text.replace(BLOCK_FRONTMATTER, '');
  if (out === text) out = text.replace(INLINE_FRONTMATTER, '');
  // Unterminated (truncated) frontmatter: drop the leading "--- key: value" run.
  if (/^\s*---\s/.test(out)) out = out.replace(/^\s*---\s+(?:[a-z_]+:\s*[^\n]*?(?=\s[a-z_]+:|\n|$)\s*)+/i, '');
  return out.trim();
}

/**
 * Turn markdown into plain text for display: links and images keep their text,
 * and emphasis, heading markers, blockquotes, code ticks and HTML tags are dropped.
 * Also cleans up link fragments left at the edges of a truncated snippet.
 */
export function stripMarkdown(text: string): string {
  if (!text) return '';
  let out = text
    // A link cut off at the end of a truncated snippet: drop it and mark the cut.
    .replace(/!?\[[^\]]*\]\([^)]*$/, '...')
    .replace(/```[a-z0-9_-]*\n?/gi, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/<(https?:\/\/[^>\s]+)>/g, '$1')
    .replace(/<\/?[a-z][a-z0-9-]*(?:\s[^<>]*)?\/?>/gi, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '$2')
    .replace(/(^|[^\w*])\*(?=\S)([^*\n]*?\S)\*(?!\w)/g, '$1$2')
    .replace(/(^|[^\w])_(?=\S)([^_\n]*?\S)_(?!\w)/g, '$1$2')
    .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '$1')
    .replace(/(^|\n)\s{0,3}>\s?/g, '$1')
    .replace(/(^|\n|\s)#{1,6}\s+/g, '$1');

  // A link cut by truncation: "...path#anchor) more text" at the start, or a stray "[text" at the end.
  out = out.replace(/^(\s*(?:\.\.\.|…)?)[^\s()[\]]*\/[^\s()[\]]*\)\s*/, '$1');
  out = out.replace(/\[([^\]]*)$/, '$1');
  return out.replace(/[ \t]{2,}/g, ' ').trim();
}

function frontmatterTitle(text: string): string | null {
  if (!/^\s*---/.test(text)) return null;
  const m = text.match(/\btitle:\s*["']?(.+?)["']?\s*(?:\n|\s[a-z_]+:\s|\s---|$)/i);
  return m ? m[1].trim() : null;
}

/** Trim to `max` characters at a sentence or word boundary, ending with an ellipsis when cut. */
export function trimSnippet(snippet: string, max = 220): string {
  let text = snippet.replace(/\s+/g, ' ').trim();
  let cut = false;

  // The API marks its own truncation with "..." which can land mid-word.
  if (/(\.\.\.|…)$/.test(text)) {
    text = text.replace(/(\.\.\.|…)$/, '').replace(/\s*\S*$/, '');
    cut = true;
  }

  if (text.length > max) {
    const slice = text.slice(0, max);
    const sentenceEnd = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('? '), slice.lastIndexOf('! '));
    if (sentenceEnd > max * 0.6) return slice.slice(0, sentenceEnd + 1);
    const space = slice.lastIndexOf(' ');
    text = slice.slice(0, space > max * 0.6 ? space : max);
    cut = true;
  }

  text = text.replace(/[\s,;:–-]+$/, '');
  return cut && text ? `${text}…` : text;
}

export function cleanResultTitle(result: ResultText): string {
  const raw = result.title ?? '';
  const fromFrontmatter = frontmatterTitle(raw);
  if (fromFrontmatter) return stripMarkdown(fromFrontmatter);
  const title = stripMarkdown(stripYAMLFrontmatter(raw));
  return title || result.section || result.path || 'Untitled';
}

export function cleanResultSnippet(result: ResultText): string {
  let snippet = stripMarkdown(stripYAMLFrontmatter(result.snippet ?? ''));
  const section = result.section?.trim();
  if (section && snippet.startsWith(section)) snippet = snippet.slice(section.length);
  return trimSnippet(snippet);
}
