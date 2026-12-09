/**
 * Clean YAML frontmatter from titles and snippets
 */

export function stripYAMLFrontmatter(text: string): string {
  if (!text) return text;
  
  // Strip YAML frontmatter (---\n...---\n)
  const yamlPattern = /^---\s*\n[\s\S]*?\n---\s*\n?/;
  let cleaned = text.replace(yamlPattern, '').trim();
  
  // Also handle inline YAML patterns like "--- title: Something description: ..."
  const inlineYamlPattern = /^---\s+.*?:/;
  if (inlineYamlPattern.test(cleaned)) {
    cleaned = cleaned.replace(/^---\s+/, '').trim();
  }
  
  return cleaned;
}

export function trimSnippet(snippet: string, maxLength: number = 200): string {
  if (!snippet || snippet.length <= maxLength) return snippet;
  
  // Trim to maxLength and find the last sentence or word boundary
  let trimmed = snippet.substring(0, maxLength);
  
  // Try to find last sentence boundary (. ! ?)
  const sentenceMatch = trimmed.match(/[.!?]\s+[A-Z]/g);
  if (sentenceMatch) {
    const lastSentence = trimmed.lastIndexOf(sentenceMatch[sentenceMatch.length - 1]);
    if (lastSentence > maxLength * 0.6) {
      return trimmed.substring(0, lastSentence + 1).trim();
    }
  }
  
  // Fall back to last word boundary
  const lastSpace = trimmed.lastIndexOf(' ');
  if (lastSpace > maxLength * 0.6) {
    return trimmed.substring(0, lastSpace).trim() + '...';
  }
  
  return trimmed.trim() + '...';
}

export function cleanResultTitle(result: any): string {
  let title = result.title || result.section || result.path || 'Untitled';
  return stripYAMLFrontmatter(title);
}

export function cleanResultSnippet(result: any): string {
  let snippet = result.snippet || '';
  snippet = stripYAMLFrontmatter(snippet);
  return trimSnippet(snippet);
}
