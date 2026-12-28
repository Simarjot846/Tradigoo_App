import { retrieveKnowledgeBase, RetrievedChunk, RetrievalResult } from './retriever';

export const RAG_REFUSAL_MESSAGE =
  "I couldn't find enough verified information in Tradigoo's knowledge base to answer that accurately.";

export interface RagDocument {
  id?: string;
  content: string;
  source: string;
  title?: string;
  section?: string;
  score?: number;
  snippet?: string;
}

export async function retrieveDocuments(query: string, k: number = 4): Promise<RagDocument[]> {
  const result = await retrieveKnowledgeBase(query, { topK: k });
  if (!result.sufficient) return [];
  return result.chunks.map((c: RetrievedChunk) => ({
    id: c.id,
    content: c.content,
    source: c.source,
    title: c.title,
    section: c.section,
    score: Number(c.combinedScore.toFixed(3)),
    snippet: c.snippet,
  }));
}

export { retrieveKnowledgeBase, type RetrievedChunk, type RetrievalResult };

export function formatContext(documents: RagDocument[]): string {
  if (documents.length === 0) {
    return 'NO_VERIFIED_CONTEXT';
  }

  return documents
    .map(
      (doc, i) =>
        `[Source ${i + 1}: ${doc.title || doc.source}${doc.section ? ` — ${doc.section}` : ''}]\n${doc.content}`
    )
    .join('\n\n---\n\n');
}
