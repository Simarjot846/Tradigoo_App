import fs from 'fs';
import path from 'path';

export interface KnowledgeChunk {
  id: string;
  docId: string;
  source: string;
  title: string;
  section: string;
  category: 'escrow' | 'delivery' | 'dispute' | 'seller' | 'faq' | 'platform';
  accessLevel: 'public';
  content: string;
  terms: string[];
}

export const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'in', 'to', 'for',
  'of', 'with', 'what', 'how', 'why', 'who', 'when', 'where', 'can', 'you',
  'this', 'that', 'it', 'i', 'me', 'my', 'your', 'our', 'we', 'do', 'does',
  'did', 'be', 'are', 'was', 'were', 'have', 'has', 'had', 'tell', 'about',
  'some', 'please', 'help', 'give', 'explain', 'show', 'much', 'many', 'any',
  'from', 'into', 'will', 'would', 'should', 'could', 'there', 'their', 'they',
]);

export function tokenizeText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s₹]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function classifySource(fileName: string): KnowledgeChunk['category'] {
  const lower = fileName.toLowerCase();
  if (lower.includes('escrow')) return 'escrow';
  if (lower.includes('delivery')) return 'delivery';
  if (lower.includes('dispute')) return 'dispute';
  if (lower.includes('seller')) return 'seller';
  if (lower.includes('faq')) return 'faq';
  return 'platform';
}

function humanizeSourceTitle(fileName: string): string {
  const base = fileName.replace(/\.txt$/i, '').replace(/[_-]+/g, ' ');
  return base.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Heading-aware chunking for Tradigoo markdown/plain-text knowledge base documents.
 * Preserves section headings and attaches source metadata to every chunk.
 */
export function loadAndChunkKnowledgeBase(
  dataDir: string = path.join(process.cwd(), 'lib', 'rag', 'data')
): KnowledgeChunk[] {
  if (!fs.existsSync(dataDir)) {
    return [];
  }

  const files = fs
    .readdirSync(dataDir)
    .filter((f) => f.endsWith('.txt') || f.endsWith('.md'))
    .sort();

  const chunks: KnowledgeChunk[] = [];

  for (const file of files) {
    const filePath = path.join(dataDir, file);
    const raw = fs.readFileSync(filePath, 'utf-8');
    const docId = file.replace(/\.(txt|md)$/i, '');
    const title = humanizeSourceTitle(file);
    const category = classifySource(file);

    // Split along markdown headings / horizontal dividers
    const sections = raw
      .split(/\n(?=##\s+)|\n---\s*\n/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 30);

    let chunkIndex = 0;
    for (const block of sections) {
      const lines = block.split(/\r?\n/);
      let sectionHeading = title;
      let bodyText = block;

      const firstHeadingLine = lines.find((l) => /^#{1,3}\s+/.test(l.trim()));
      if (firstHeadingLine) {
        sectionHeading = firstHeadingLine.replace(/^#{1,3}\s+/, '').trim();
        bodyText = lines
          .filter((l) => l !== firstHeadingLine)
          .join('\n')
          .trim();
      }

      if (bodyText.length < 20) continue;

      // Sub-chunk very long sections with small overlap (target <= 900 chars)
      const MAX_CHUNK_CHARS = 900;
      const OVERLAP_CHARS = 120;

      if (bodyText.length <= MAX_CHUNK_CHARS) {
        const content = `${sectionHeading}\n${bodyText}`;
        chunks.push({
          id: `${docId}::${chunkIndex++}`,
          docId,
          source: file,
          title,
          section: sectionHeading,
          category,
          accessLevel: 'public',
          content,
          terms: tokenizeText(content),
        });
      } else {
        let start = 0;
        while (start < bodyText.length) {
          const end = Math.min(bodyText.length, start + MAX_CHUNK_CHARS);
          const slice = bodyText.slice(start, end).trim();
          if (slice.length >= 30) {
            const content = `${sectionHeading}\n${slice}`;
            chunks.push({
              id: `${docId}::${chunkIndex++}`,
              docId,
              source: file,
              title,
              section: sectionHeading,
              category,
              accessLevel: 'public',
              content,
              terms: tokenizeText(content),
            });
          }
          if (end >= bodyText.length) break;
          start = end - OVERLAP_CHARS;
        }
      }
    }
  }

  return chunks;
}
