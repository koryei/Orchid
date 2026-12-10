import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, SemanticClient, createClient } from "../src/client.js";
import {
  ConceptByNameInput,
  MCP_TOOLS,
  SearchConceptsInput,
  createConceptByNameTool,
  createSearchConceptsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
}

const CONCEPT_SAMPLE = {
  status: "OK",
  copyright: "Copyright (c) 2016 The New York Times Company. All Rights Reserved.",
  num_results: 1,
  results: [
    {
      concept_id: 112,
      concept_name: "Baseball",
      concept_type: "nytd_des",
      concept_status: "Active",
      vernacular: "Baseball",
      is_times_tag: 1,
      concept_created: "2011-01-01T00:00:00Z",
      concept_updated: "2012-02-02T00:00:00Z",
      ancestors: [{ concept_id: 111, concept_name: "Sports", concept_type: "nytd_des" }],
      descendants: [{ concept_id: 113, concept_name: "Major League Baseball", concept_type: "nytd_org" }],
      links: [
        {
          concept_id: 112,
          concept_name: "Baseball",
          link: "http://dbpedia.org/resource/Baseball",
          link_id: 7,
          link_type: "External",
          mapping_type: "Exact",
          relation: "closeMatch",
        },
      ],
      taxonomy: [
        {
          source_concept_id: 112,
          source_concept_name: "Baseball",
          target_concept_id: 900,
          target_concept_name: "Sport",
          taxonomic_relation: "is-a",
          taxonomic_verification_status: "verified",
        },
      ],
      combinations: [
        {
          combination_note: "Baseball as a topic",
          combination_source_concept_id: 112,
          combination_source_concept_name: "Baseball",
          combination_target_concept_id: 77,
          combination_target_concept_name: "History",
        },
      ],
      scope_notes: [
        { scope_note: "A bat-and-ball sport.", scope_note_name: "definition", scope_note_type: "note" },
      ],
      search_api_query: "http://api.nytimes.com/svc/search/v2/articlesearch.json?fq=descriptor:Baseball",
      article_list: {
        total: 1,
        results: [
          {
            title: "Yankees Win",
            byline: "By A Reporter",
            body: "Snippet text",
            date: "20140101",
            url: "http://www.nytimes.com/2014/01/01/sports/baseball/yankees-win.html",
            document_type: "article",
            type_of_material: "News",
            concepts: { nytd_des: ["Baseball"], nytd_org: ["Yankees"], nytd_per: ["Jeter, Derek"] },
          },
        ],
      },
    },
  ],
};

const SEARCH_SAMPLE = {
  status: "OK",
  copyright: "Copyright (c) 2016 The New York Times Company. All Rights Reserved.",
  num_results: 2,
  results: [
    { concept_id: 112, concept_name: "Baseball", concept_type: "nytd_des", vernacular: "Baseball", is_times_tag: 1 },
    { concept_id: 113, concept_name: "Yankees", concept_type: "nytd_org", vernacular: "Yankees", is_times_tag: 1 },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({ url: String(input), method: init?.method ?? "GET", accept: headers.get("Accept") });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover both OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(["GET /name/{concept-type}/{specific-concept}.json", "GET /search.json"]);

    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("search_concepts")?.path).toBe("/search.json");
  });
});

describe("SemanticClient", () => {
  test("getConceptByName builds the templated path and query parameters", async () => {
    const mock = makeFetch([jsonResponse(CONCEPT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.getConceptByName({
      conceptType: "nytd_des",
      specificConcept: "Baseball",
      query: "baseball",
      fields: "all",
    });

    expect(result.num_results).toBe(1);
    expect(result.results?.[0]?.concept_name).toBe("Baseball");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.nytimes.com");
    expect(url.pathname).toBe("/svc/semantic/v2/concept/name/nytd_des/Baseball.json");
    expect(url.searchParams.get("query")).toBe("baseball");
    expect(url.searchParams.get("fields")).toBe("all");
    expect(url.searchParams.get("api-key")).toBe("secret-key");
  });

  test("getConceptByName percent-encodes path segments and omits absent optional fields", async () => {
    const mock = makeFetch([jsonResponse(CONCEPT_SAMPLE)]);
    const client = new SemanticClient({ fetch: mock.fetch, apiKey: "k" });
    await client.getConceptByName({
      conceptType: "nytd_per",
      specificConcept: "Derek Jeter",
      query: "jeter",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/semantic/v2/concept/name/nytd_per/Derek%20Jeter.json");
    expect(url.searchParams.get("fields")).toBeNull();
  });

  test("searchConcepts sends query and offset and parses the relation list", async () => {
    const mock = makeFetch([jsonResponse(SEARCH_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseUrl: "https://example.test/svc/semantic/v2/concept/" });
    const result = await client.searchConcepts({ query: "baseball", offset: 10, fields: "links" });

    expect(result.results?.length).toBe(2);
    expect(result.results?.[1]?.concept_type).toBe("nytd_org");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/svc/semantic/v2/concept/search.json");
    expect(url.searchParams.get("query")).toBe("baseball");
    expect(url.searchParams.get("offset")).toBe("10");
    expect(url.searchParams.get("fields")).toBe("links");
  });

  test("retries a 429 response using Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SEARCH_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });
    const result = await client.searchConcepts({ query: "baseball" });

    expect(result.status).toBe("OK");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SEARCH_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.searchConcepts({ query: "baseball" });

    expect(result.num_results).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "forbidden" }, 403)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    await expect(client.searchConcepts({ query: "baseball" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    await expect(client.searchConcepts({ query: "baseball" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SEARCH_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.searchConcepts({ query: "baseball" })).rejects.toThrow("apiKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SEARCH_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseUrl: "file:///etc/passwd" });

    await expect(client.searchConcepts({ query: "baseball" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_concept_by_name handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(CONCEPT_SAMPLE)]);
    const tool = createConceptByNameTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({
      conceptType: "nytd_org",
      specificConcept: "Yankees",
      query: "yankees",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.results?.[0]?.article_list?.total).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/semantic/v2/concept/name/nytd_org/Yankees.json");
  });

  test("search_concepts handler forwards offset and an explicit api key", async () => {
    const mock = makeFetch([jsonResponse(SEARCH_SAMPLE)]);
    const tool = createSearchConceptsTool({ fetch: mock.fetch });
    const parsed = SearchConceptsInput.safeParse({ query: "baseball", offset: 20, apiKey: "override" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("offset")).toBe("20");
    expect(url.searchParams.get("api-key")).toBe("override");
  });

  test("schemas reject empty strings and unknown properties", () => {
    expect(ConceptByNameInput.safeParse({ conceptType: "nytd_des", specificConcept: "", query: "x" }).success).toBe(false);
    expect(ConceptByNameInput.safeParse({ conceptType: "bad-type", specificConcept: "A", query: "x" }).success).toBe(false);
    expect(SearchConceptsInput.safeParse({ query: "x", unexpected: true }).success).toBe(false);
    expect(SearchConceptsInput.safeParse({ query: "" }).success).toBe(false);
  });
});
