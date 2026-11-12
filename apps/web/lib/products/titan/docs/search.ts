import { DOC_PAGES, docHref, SPACES, type SpaceId } from "../devdocs";
import { contentFor } from "./content";
import { toMarkdown, slugify, type DocContent, type Block } from "./schema";

export interface DocSearchResult {
  pageTitle: string;
  heading: string;
  url: string;
  snippet: string;
  score: number;
}

interface DocChunk {
  space: SpaceId;
  slug: string;
  pageTitle: string;
  heading: string;
  url: string;
  text: string;
  tokens: string[];
  tokenCounts: Map<string, number>;
  length: number;
}

const STOP_WORDS = new Set([
  "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are",
  "as", "at", "be", "because", "been", "before", "being", "below", "between", "both", "but",
  "by", "can", "could", "did", "do", "does", "doing", "down", "during", "each", "few", "for",
  "from", "further", "had", "has", "have", "having", "he", "her", "here", "hers", "herself",
  "him", "himself", "his", "how", "i", "if", "in", "into", "is", "it", "its", "itself", "just",
  "me", "more", "most", "my", "myself", "no", "nor", "not", "now", "of", "off", "on", "once",
  "only", "or", "other", "our", "ours", "ourselves", "out", "over", "own", "same", "she",
  "should", "so", "some", "such", "than", "that", "the", "their", "theirs", "them", "themselves",
  "then", "there", "these", "they", "this", "those", "through", "to", "too", "under", "until",
  "up", "very", "was", "we", "were", "what", "when", "where", "which", "while", "who", "whom",
  "why", "with", "would", "you", "your", "yours", "yourself", "yourselves",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_\-\s]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function countTokens(tokens: string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const t of tokens) {
    map.set(t, (map.get(t) ?? 0) + 1);
  }
  return map;
}

class DocsIndex {
  chunks: DocChunk[] = [];
  docFreq = new Map<string, number>();
  avgDocLength = 0;
  totalDocs = 0;
  initialized = false;

  init() {
    if (this.initialized) return;
    this.initialized = true;

    const allChunks: DocChunk[] = [];

    for (const page of DOC_PAGES) {
      const content = contentFor(page.space, page.slug);
      const baseUrl = docHref(page.space, page.slug);

      if (!content || !content.blocks || content.blocks.length === 0) {
        // Fallback for pages without structured content blocks
        const text = page.title;
        const tokens = tokenize(text);
        if (tokens.length > 0) {
          allChunks.push({
            space: page.space,
            slug: page.slug,
            pageTitle: page.title,
            heading: page.title,
            url: baseUrl,
            text,
            tokens,
            tokenCounts: countTokens(tokens),
            length: tokens.length,
          });
        }
        continue;
      }

      // Split page content into heading-level chunks
      let curHeading = page.title;
      let curUrl = baseUrl;
      let curLines: string[] = [];

      if (content.lead) {
        curLines.push(content.lead);
      }

      const flushChunk = () => {
        if (curLines.length === 0) return;
        const text = curLines.join("\n").trim();
        if (!text) return;
        const tokens = tokenize(`${page.title} ${curHeading} ${text}`);
        if (tokens.length === 0) return;

        allChunks.push({
          space: page.space,
          slug: page.slug,
          pageTitle: page.title,
          heading: curHeading,
          url: curUrl,
          text,
          tokens,
          tokenCounts: countTokens(tokens),
          length: tokens.length,
        });
        curLines = [];
      };

      for (const block of content.blocks) {
        if (block.t === "h2" || block.t === "h3") {
          flushChunk();
          curHeading = block.text;
          const hId = block.id ?? slugify(block.text);
          curUrl = `${baseUrl}#${hId}`;
        } else if (block.t === "p") {
          curLines.push(block.text);
        } else if (block.t === "list") {
          curLines.push(...block.items);
        } else if (block.t === "steps") {
          for (const s of block.items) {
            curLines.push(`${s.title}: ${s.body}`);
          }
        } else if (block.t === "table") {
          curLines.push(block.head.join(" "));
          for (const row of block.rows) {
            curLines.push(row.join(" "));
          }
        } else if (block.t === "callout") {
          curLines.push(block.text);
        } else if (block.t === "cards") {
          for (const c of block.items) {
            curLines.push(`${c.title}: ${c.body}`);
          }
        } else if (block.t === "code") {
          if (block.title) curLines.push(block.title);
          curLines.push(block.code);
        }
      }
      flushChunk();
    }

    this.chunks = allChunks;
    this.totalDocs = allChunks.length;

    let totalLen = 0;
    for (const c of allChunks) {
      totalLen += c.length;
      for (const term of c.tokenCounts.keys()) {
        this.docFreq.set(term, (this.docFreq.get(term) ?? 0) + 1);
      }
    }
    this.avgDocLength = this.totalDocs > 0 ? totalLen / this.totalDocs : 1;
  }

  search(query: string, limit = 3): DocSearchResult[] {
    this.init();
    const queryTokens = tokenize(query);
    if (queryTokens.length === 0) return [];

    const k1 = 1.2;
    const b = 0.75;
    const scored: Array<{ chunk: DocChunk; score: number }> = [];

    const queryLower = query.toLowerCase().trim();

    for (const chunk of this.chunks) {
      let score = 0;
      let matchedTerms = 0;

      for (const t of queryTokens) {
        const count = chunk.tokenCounts.get(t);
        if (count && count > 0) {
          matchedTerms++;
          const df = this.docFreq.get(t) ?? 1;
          const idf = Math.log(1 + (this.totalDocs - df + 0.5) / (df + 0.5));
          const num = count * (k1 + 1);
          const denom = count + k1 * (1 - b + b * (chunk.length / this.avgDocLength));
          let termScore = idf * (num / denom);

          // Boost matches in title and heading
          const inPageTitle = chunk.pageTitle.toLowerCase().includes(t);
          const inHeading = chunk.heading.toLowerCase().includes(t);
          if (inPageTitle) termScore *= 2.5;
          if (inHeading) termScore *= 2.0;

          score += termScore;
        }
      }

      // Require at least half of query tokens to match when query has 2+ tokens, or min score threshold
      const coverage = matchedTerms / queryTokens.length;
      if (queryTokens.length > 1 && coverage < 0.4) continue;

      if (matchedTerms > 0 && score >= 1.2) {
        // Phrase match bonus
        if (chunk.text.toLowerCase().includes(queryLower)) {
          score += 4.0;
        }
        if (chunk.pageTitle.toLowerCase().includes(queryLower)) {
          score += 6.0;
        }
        if (chunk.heading.toLowerCase().includes(queryLower)) {
          score += 5.0;
        }

        // Coverage bonus (rewards matching multiple query tokens)
        score *= (0.5 + 0.5 * coverage);

        scored.push({ chunk, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);

    // Deduplicate by page so top results give diverse pages unless specifically relevant
    const seenUrls = new Set<string>();
    const results: DocSearchResult[] = [];

    for (const item of scored) {
      const pageKey = item.chunk.url.split("#")[0]!;
      // Allow at most 2 chunks from the same page
      const samePageCount = results.filter((r) => r.url.split("#")[0] === pageKey).length;
      if (samePageCount >= 2) continue;

      if (!seenUrls.has(item.chunk.url)) {
        seenUrls.add(item.chunk.url);

        // Generate clean snippet (up to 220 chars)
        let snippet = item.chunk.text.replace(/\s+/g, " ").trim();
        if (snippet.length > 220) {
          snippet = snippet.slice(0, 217) + "…";
        }

        results.push({
          pageTitle: item.chunk.pageTitle,
          heading: item.chunk.heading,
          url: item.chunk.url,
          snippet,
          score: Math.round(item.score * 100) / 100,
        });

        if (results.length >= limit) break;
      }
    }

    return results;
  }
}

const docsIndexInstance = new DocsIndex();

/**
 * Searches all 85 Titan GitBook documentation pages using in-memory BM25 scoring.
 * Completely local, zero network calls, zero external embeddings.
 */
export function searchTitanDocs(query: string, limit = 3): DocSearchResult[] {
  return docsIndexInstance.search(query, limit);
}
