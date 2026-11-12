import { describe, expect, it } from "vitest";
import { searchTitanDocs } from "@/lib/products/titan/docs/search";

describe("Titan documentation search (BM25 keyword retrieval)", () => {
  const TEST_QUERIES: Array<{ query: string; expectedSubstring: string }> = [
    { query: "what is the minimum limit order", expectedSubstring: "limit-orders" },
    { query: "how do I get an API key", expectedSubstring: "api-access" },
    { query: "what does DART stand for", expectedSubstring: "dart" },
    { query: "why did my swap fail", expectedSubstring: "swap" },
    { query: "what is Prime mode", expectedSubstring: "quickstart-1" },
    { query: "how much does the Build plan cost", expectedSubstring: "plans-rate-limits-credits" },
    { query: "how do I stream swap quotes", expectedSubstring: "stream-and-execute" },
    { query: "what is Argos", expectedSubstring: "introduction" },
    { query: "how do taker orders work for searchers", expectedSubstring: "take-order" },
    { query: "what are the error codes for limit orders", expectedSubstring: "error-codes" },
    { query: "how do I connect to Titan Direct", expectedSubstring: "direct" },
    { query: "what is the latency in Frankfurt", expectedSubstring: "latency" },
    { query: "how does conditional order work", expectedSubstring: "special-order-types" },
    { query: "what is Slice order", expectedSubstring: "slice" },
    { query: "how to collect fees in Swap API", expectedSubstring: "fee-collection" },
    { query: "what is Titan Genesis 50", expectedSubstring: "titan-genesis-50" },
    { query: "how to use DART Swap API", expectedSubstring: "dart" },
    { query: "what SDK is available", expectedSubstring: "sdk" },
    { query: "community and support channels", expectedSubstring: "community-and-support" },
    { query: "what venues are supported", expectedSubstring: "info" },
  ];

  for (const { query, expectedSubstring } of TEST_QUERIES) {
    it(`retrieves expected page for query: "${query}"`, () => {
      const results = searchTitanDocs(query, 3);
      expect(results.length).toBeGreaterThan(0);
      const matched = results.some((r) => r.url.toLowerCase().includes(expectedSubstring));
      expect(matched).toBe(true);
    });
  }

  it("returns empty array for completely unrelated query", () => {
    const results = searchTitanDocs("where can I buy purple elephants on mars", 3);
    expect(results).toEqual([]);
  });

  it("returns snippets and scores on matches", () => {
    const results = searchTitanDocs("what is prime mode", 1);
    expect(results).toHaveLength(1);
    expect(results[0]!.snippet.length).toBeGreaterThan(20);
    expect(results[0]!.score).toBeGreaterThan(1);
    expect(results[0]!.url).toContain("/titan/docs/");
  });
});
