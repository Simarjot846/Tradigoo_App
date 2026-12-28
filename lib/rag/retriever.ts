import { KnowledgeChunk, loadAndChunkKnowledgeBase, tokenizeText } from './chunker';
import { cosineSimilarity, embedTexts } from './embeddings';

export interface RetrievedChunk {
  id: string;
  source: string;
  title: string;
  section: string;
  category: string;
  content: string;
  lexicalScore: number;
  vectorScore: number;
  combinedScore: number;
  snippet: string;
}

export interface RetrievalResult {
  chunks: RetrievedChunk[];
  sufficient: boolean;
  mode: 'hybrid' | 'lexical';
  topScore: number;
}

// Strict relevance thresholds: queries below these MUST be refused verbatim.
const MIN_LEXICAL_SCORE = 0.22;
const MIN_VECTOR_SCORE = 0.62;
const MIN_HYBRID_SCORE = 0.42;

let cachedChunks: KnowledgeChunk[] | null = null;
let cachedDocEmbeddings: Map<string, number[]> | null = null;

function getIndexedChunks(): KnowledgeChunk[] {
  if (!cachedChunks) {
    cachedChunks = loadAndChunkKnowledgeBase();
  }
  return cachedChunks;
}

export function resetRagCache() {
  cachedChunks = null;
  cachedDocEmbeddings = null;
}

/**
 * Pure lexical scoring (normalized term-overlap + exact phrase + section boost)
 * normalized to [0, 1] so thresholds remain predictable across query lengths.
 */
export function computeLexicalScore(query: string, queryTerms: string[], chunk: KnowledgeChunk): number {
  if (queryTerms.length === 0) return 0;

  const contentLower = chunk.content.toLowerCase();
  const sectionLower = chunk.section.toLowerCase();
  const chunkTermSet = new Set(chunk.terms);

  // Build frequency map for simple TF weighting
  const tfMap = new Map<string, number>();
  for (const t of chunk.terms) {
    tfMap.set(t, (tfMap.get(t) || 0) + 1);
  }

  let matchedWeight = 0;
  let maxPossibleWeight = 0;

  for (const term of queryTerms) {
    const termWeight = term.length >= 5 ? 1.4 : 1.0;
    maxPossibleWeight += termWeight;

    if (chunkTermSet.has(term)) {
      const tfBoost = Math.min(0.25, ((tfMap.get(term) || 1) - 1) * 0.08);
      const headingBoost = sectionLower.includes(term) ? 0.25 : 0;
      matchedWeight += termWeight * Math.min(1.2, 0.85 + tfBoost + headingBoost);
    } else if (term.length >= 4) {
      // Light stem/prefix match (e.g., "disputes" <-> "dispute", "orders" <-> "order")
      const stem = term.slice(0, Math.max(4, term.length - 2));
      if (contentLower.includes(stem)) {
        matchedWeight += termWeight * 0.55;
      }
    }
  }

  const baseScore = maxPossibleWeight > 0 ? matchedWeight / maxPossibleWeight : 0;

  // Small boost if full clean query substring occurs verbatim in chunk
  const cleanQuery = query.toLowerCase().trim();
  const phraseBoost = cleanQuery.length >= 8 && contentLower.includes(cleanQuery) ? 0.15 : 0;

  return Math.min(1, baseScore + phraseBoost);
}

async function ensureDocEmbeddings(chunks: KnowledgeChunk[]): Promise<Map<string, number[]> | null> {
  if (cachedDocEmbeddings && cachedDocEmbeddings.size > 0) {
    return cachedDocEmbeddings;
  }
  const embeddings = await embedTexts(chunks.map((c) => c.content));
  if (!embeddings) return null;

  const map = new Map<string, number[]>();
  for (let i = 0; i < chunks.length; i++) {
    const vec = embeddings[i];
    if (vec) map.set(chunks[i].id, vec);
  }
  if (map.size > 0) {
    cachedDocEmbeddings = map;
    return map;
  }
  return null;
}

/**
 * Hybrid RAG Retriever:
 * 1. Scores every approved knowledge-base chunk with normalized lexical scoring.
 * 2. When GEMINI_API_KEY is available, combines with Gemini Embedding 2 cosine similarity.
 * 3. Applies strict relevance threshold — NEVER returns unrelated fallback chunks!
 */
export async function retrieveKnowledgeBase(
  query: string,
  options?: {
    topK?: number;
    categoryFilter?: string[];
    useEmbeddings?: boolean;
  }
): Promise<RetrievalResult> {
  const topK = options?.topK ?? 4;
  const useEmbeddings = options?.useEmbeddings !== false;
  const allChunks = getIndexedChunks();

  const filteredChunks =
    options?.categoryFilter && options.categoryFilter.length > 0
      ? allChunks.filter((c) => options.categoryFilter!.includes(c.category))
      : allChunks;

  const queryTerms = tokenizeText(query);
  if (filteredChunks.length === 0 || queryTerms.length === 0) {
    return { chunks: [], sufficient: false, mode: 'lexical', topScore: 0 };
  }

  let docEmbeddings: Map<string, number[]> | null = null;
  let queryEmbedding: number[] | null = null;

  if (useEmbeddings && process.env.GEMINI_API_KEY?.trim()) {
    const [embMap, qEmbArr] = await Promise.all([
      ensureDocEmbeddings(filteredChunks),
      embedTexts([query]),
    ]);
    docEmbeddings = embMap;
    queryEmbedding = qEmbArr?.[0] ?? null;
  }

  const mode: 'hybrid' | 'lexical' = docEmbeddings && queryEmbedding ? 'hybrid' : 'lexical';

  const scored: RetrievedChunk[] = filteredChunks.map((chunk) => {
    const lexicalScore = computeLexicalScore(query, queryTerms, chunk);
    const vec = docEmbeddings?.get(chunk.id);
    const vectorScore =
      queryEmbedding && vec ? Math.max(0, cosineSimilarity(queryEmbedding, vec)) : 0;

    const combinedScore =
      mode === 'hybrid'
        ? 0.6 * vectorScore + 0.4 * lexicalScore
        : lexicalScore;

    const snippet = chunk.content.replace(/\s+/g, ' ').trim().slice(0, 180);

    return {
      id: chunk.id,
      source: chunk.source,
      title: chunk.title,
      section: chunk.section,
      category: chunk.category,
      content: chunk.content,
      lexicalScore,
      vectorScore,
      combinedScore,
      snippet: snippet.length === 180 ? `${snippet}…` : snippet,
    };
  });

  scored.sort((a, b) => b.combinedScore - a.combinedScore);

  const qualifying = scored.filter((item) => {
    if (mode === 'hybrid') {
      return (
        item.combinedScore >= MIN_HYBRID_SCORE ||
        item.vectorScore >= MIN_VECTOR_SCORE ||
        item.lexicalScore >= 0.45
      );
    }
    return item.lexicalScore >= MIN_LEXICAL_SCORE;
  });

  const top = qualifying.slice(0, topK);
  const topScore = top[0]?.combinedScore ?? scored[0]?.combinedScore ?? 0;

  return {
    chunks: top,
    sufficient: top.length > 0,
    mode,
    topScore,
  };
}
