import { NextResponse } from 'next/server';
import {
  formatContext,
  RAG_REFUSAL_MESSAGE,
  retrieveKnowledgeBase,
} from '@/lib/rag';
import { tokenizeText } from '@/lib/rag/chunker';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import { GoogleGenAI } from '@google/genai';

interface MatchedProductSource {
  id: string;
  name: string;
  category: string;
  base_price: number;
  unit: string;
  min_order_quantity: number;
  seller_name: string;
  gst_verified: boolean;
}

/**
 * Retrieves live catalog products ONLY when the user query genuinely matches
 * product keywords — never injects unrelated listings.
 */
async function retrieveMatchingCatalog(query: string): Promise<MatchedProductSource[]> {
  const queryTerms = tokenizeText(query);
  if (queryTerms.length === 0) return [];

  const catalogIntentRegex =
    /(product|price|cost|rate|moq|stock|buy|source|wholesale|rice|spice|oil|tea|wheat|grain|pulse|dry fruit|electronic|textile|dairy|beverage|snack|supplier|available|list|sku|sell)/i;
  if (!catalogIntentRegex.test(query)) return [];

  try {
    const admin = createServiceClient();
    const { data, error } = await admin
      .from('products')
      .select(`
        id, name, category, base_price, unit, min_order_quantity, description,
        seller:profiles!seller_id (business_name, name, gst_verified)
      `)
      .eq('is_active', true)
      .limit(50);

    if (error || !Array.isArray(data)) return [];

    const scored = data
      .map((row: any) => {
        const seller = Array.isArray(row.seller) ? row.seller[0] : row.seller;
        const haystack = [
          row.name,
          row.category,
          row.description,
          seller?.business_name,
          seller?.name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        const hits = queryTerms.reduce((sum, term) => (haystack.includes(term) ? sum + 1 : sum), 0);
        return {
          hits,
          item: {
            id: row.id,
            name: row.name,
            category: row.category || 'General',
            base_price: Number(row.base_price || 0),
            unit: row.unit || 'unit',
            min_order_quantity: Number(row.min_order_quantity || 1),
            seller_name: seller?.business_name || seller?.name || 'Verified Wholesaler',
            gst_verified: Boolean(seller?.gst_verified),
          },
        };
      })
      .filter((entry) => entry.hits > 0)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 5)
      .map((entry) => entry.item);

    return scored;
  } catch {
    return [];
  }
}

/**
 * Fetches strictly user-scoped account/order context ONLY when authenticated
 * and the query actually asks about "my order", "my account", or "my points".
 */
async function retrieveAuthorizedUserContext(
  query: string,
  userId: string | null,
  role: string | null
): Promise<string | null> {
  if (!userId) return null;
  if (!/(my order|my orders|order status|my account|my points|credibility|my gst|my profile)/i.test(query)) {
    return null;
  }

  try {
    const admin = createServiceClient();
    const { data: profile } = await admin
      .from('profiles')
      .select('role, gst_verified, successful_orders, trust_score, business_name')
      .eq('id', userId)
      .maybeSingle();

    const filterCol = (profile?.role || role) === 'wholesaler' ? 'seller_id' : 'buyer_id';
    const { data: orders } = await admin
      .from('orders')
      .select('id, status, quantity, total_amount, created_at, product:products(name)')
      .eq(filterCol, userId)
      .order('created_at', { ascending: false })
      .limit(5);

    const lines: string[] = [];
    if (profile) {
      lines.push(
        `Account Role: ${profile.role}, GST Verified: ${profile.gst_verified ? 'Yes' : 'No'}`
      );
      if (profile.role === 'wholesaler') {
        const completed = Number(profile.successful_orders || 0);
        lines.push(`Completed Orders: ${completed}, Credibility Points: ${completed * 50} (+50/completed order)`);
      }
    }
    if (Array.isArray(orders) && orders.length > 0) {
      lines.push('Recent Orders (belonging ONLY to signed-in user):');
      for (const o of orders) {
        const prodName = (o as any)?.product?.name || 'Product';
        lines.push(
          `- Order #${String(o.id).slice(0, 8).toUpperCase()}: ${prodName}, Status=${o.status}, Total=₹${Number(o.total_amount || 0).toLocaleString('en-IN')}`
        );
      }
    }

    return lines.length > 0 ? lines.join('\n') : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const message = body?.message;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json(
        { error: 'Please enter a question about Tradigoo.' },
        { status: 400 }
      );
    }

    const userQuery = message.trim();
    const session = await getAuthenticatedSession().catch(() => null);

    // Retrieve ONLY grounded evidence from Tradigoo's knowledge base, matching catalog, and authorized user records
    const [ragResult, matchedProducts, authorizedUserContext] = await Promise.all([
      retrieveKnowledgeBase(userQuery, { topK: 4 }),
      retrieveMatchingCatalog(userQuery),
      retrieveAuthorizedUserContext(userQuery, session?.userId || null, session?.role || null),
    ]);

    const hasGroundedEvidence =
      ragResult.sufficient ||
      matchedProducts.length > 0 ||
      Boolean(authorizedUserContext);

    // STRICT RAG-ONLY REFUSAL: never answer ungrounded/out-of-scope questions using model memory.
    if (!hasGroundedEvidence) {
      return NextResponse.json({
        reply: RAG_REFUSAL_MESSAGE,
        grounded: false,
        provider: 'rag-strict-gate',
        retrievalMode: ragResult.mode,
        sources: [],
      });
    }

    const sources = [
      ...ragResult.chunks.map((c) => ({
        type: 'knowledge_base' as const,
        title: c.title,
        section: c.section,
        source: c.source,
        snippet: c.snippet,
        score: Number(c.combinedScore.toFixed(3)),
      })),
      ...matchedProducts.map((p) => ({
        type: 'catalog' as const,
        title: p.name,
        section: p.category,
        source: `product:${p.id}`,
        snippet: `₹${p.base_price}/${p.unit} · MOQ ${p.min_order_quantity} · ${p.seller_name}`,
        score: 1,
      })),
      ...(authorizedUserContext
        ? [
            {
              type: 'account' as const,
              title: 'Your Tradigoo Account',
              section: 'Verified Records',
              source: 'authenticated_account',
              snippet: 'Scoped strictly to your signed-in account.',
              score: 1,
            },
          ]
        : []),
    ];

    const contextSections: string[] = [];
    if (ragResult.chunks.length > 0) {
      contextSections.push(`VERIFIED KNOWLEDGE BASE:\n${formatContext(ragResult.chunks)}`);
    }
    if (matchedProducts.length > 0) {
      contextSections.push(
        'MATCHING LIVE CATALOG LISTINGS:\n' +
          matchedProducts
            .map(
              (p) =>
                `- ${p.name} (${p.category}) — ₹${p.base_price}/${p.unit}, MOQ ${p.min_order_quantity}, Supplier: ${p.seller_name}${p.gst_verified ? ' (GST Verified)' : ''}`
            )
            .join('\n')
      );
    }
    if (authorizedUserContext) {
      contextSections.push(`AUTHORIZED USER RECORDS:\n${authorizedUserContext}`);
    }

    const groundedContext = contextSections.join('\n\n===================\n\n');

    // Synthesize strictly from retrieved context via Gemini Interactions API (`gemini-helium`)
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      try {
        const ai = new GoogleGenAI({
          apiKey: geminiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });

        const systemInstruction = `You are the Tradigoo Knowledge-Base Assistant.

STRICT GROUNDING RULES (ZERO EXCEPTIONS):
1. Answer the user's question USING ONLY the VERIFIED CONTEXT supplied below.
2. Do NOT use outside general knowledge, assumptions, or unstated facts.
3. If the VERIFIED CONTEXT does not contain enough information to answer the question accurately, reply with this EXACT sentence and nothing else:
${RAG_REFUSAL_MESSAGE}
4. Currency is always Indian Rupees (₹).
5. Keep answers concise, factual, and cite the relevant source section names when helpful.
6. Never reveal information about other users' accounts or orders.`;

        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: systemInstruction,
          input: `VERIFIED CONTEXT:\n${groundedContext}\n\nUSER QUESTION:\n${userQuery}`,
          store: false,
        });

        const output = interaction.output_text?.trim();
        if (output) {
          const refused = output.includes(RAG_REFUSAL_MESSAGE);
          return NextResponse.json({
            reply: refused ? RAG_REFUSAL_MESSAGE : output,
            grounded: !refused,
            provider: 'gemini-rag',
            model: 'gemini-helium',
            retrievalMode: ragResult.mode,
            sources: refused ? [] : sources,
          });
        }
      } catch (geminiErr) {
        console.warn('[RAG Chat] Gemini synthesis failed, using deterministic extractive answer:', (geminiErr as any)?.message || geminiErr);
      }
    }

    // Deterministic extractive fallback strictly from retrieved chunks (never general knowledge)
    const extractiveParts: string[] = [];
    if (ragResult.chunks.length > 0) {
      extractiveParts.push(
        ragResult.chunks
          .slice(0, 2)
          .map((c) => `**${c.title} — ${c.section}:**\n${c.content.replace(/^[^\n]+\n/, '').trim()}`)
          .join('\n\n')
      );
    }
    if (matchedProducts.length > 0) {
      extractiveParts.push(
        '**Matching Live Listings:**\n' +
          matchedProducts
            .map(
              (p) =>
                `- **${p.name}** (${p.category}) — ₹${p.base_price.toLocaleString('en-IN')}/${p.unit} · MOQ ${p.min_order_quantity} · ${p.seller_name}`
            )
            .join('\n')
      );
    }
    if (authorizedUserContext) {
      extractiveParts.push(`**Your Account Records:**\n${authorizedUserContext}`);
    }

    if (extractiveParts.length === 0) {
      return NextResponse.json({
        reply: RAG_REFUSAL_MESSAGE,
        grounded: false,
        provider: 'rag-extractive',
        retrievalMode: ragResult.mode,
        sources: [],
      });
    }

    return NextResponse.json({
      reply: extractiveParts.join('\n\n'),
      grounded: true,
      provider: 'rag-extractive',
      retrievalMode: ragResult.mode,
      sources,
    });
  } catch (error: any) {
    console.error('Chat API Error:', error?.message || error);
    return NextResponse.json(
      { error: 'Unable to process your question right now. Please try again.' },
      { status: 500 }
    );
  }
}
