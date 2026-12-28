import { GoogleGenAI } from '@google/genai';

const embeddingCache = new Map<string, number[]>();

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

/**
 * Generates embeddings via Gemini `gemini-embedding-2` (server-side only).
 * Returns null if GEMINI_API_KEY is unset or embedding API fails so caller
 * can gracefully fall back to strict lexical BM25 retrieval.
 */
export async function embedTexts(texts: string[]): Promise<Array<number[] | null> | null> {
  if (texts.length === 0) return [];
  const ai = getGeminiClient();
  if (!ai) return null;

  const results: Array<number[] | null> = new Array(texts.length).fill(null);
  const uncachedIndices: number[] = [];
  const uncachedTexts: string[] = [];

  for (let i = 0; i < texts.length; i++) {
    const key = texts[i].slice(0, 2000);
    const cached = embeddingCache.get(key);
    if (cached) {
      results[i] = cached;
    } else {
      uncachedIndices.push(i);
      uncachedTexts.push(key);
    }
  }

  if (uncachedTexts.length === 0) {
    return results;
  }

  try {
    const response = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: uncachedTexts,
    });

    const vectors = response.embeddings || [];
    for (let i = 0; i < uncachedIndices.length; i++) {
      const vec = vectors[i]?.values;
      if (Array.isArray(vec) && vec.length > 0) {
        embeddingCache.set(uncachedTexts[i], vec);
        results[uncachedIndices[i]] = vec;
      }
    }

    return results;
  } catch (err) {
    console.warn('[RAG Embeddings] Falling back to lexical BM25 scoring:', (err as any)?.message || err);
    return null;
  }
}
