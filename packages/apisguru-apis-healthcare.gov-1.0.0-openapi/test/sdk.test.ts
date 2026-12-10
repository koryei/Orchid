import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HealthcareClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
} from "../src/client.js";
import {
  ListQueryInput,
  MCP_TOOLS,
  PageQueryInput,
  StateQueryInput,
  createMcpTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
}

const ARTICLE = {
  id: "abc",
  title: "How to enroll",
  content: "<p>Enroll today</p>",
  categories: [["basics"]],
  topics: [["enrollment"]],
  published: true,
  sort: 1,
};

const PAGE = {
  id: "page-1",
  title: "Health coverage",
  content: "<p>Coverage</p>",
  categories: ["basics"],
  tags: ["tag"],
  published: true,
  sort: 2,
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function htmlResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/html" } });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({ url: String(input), method: init?.method ?? "GET", accept: headers.get("Accept") });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function clientWith(responses: Response[], options: ClientOptions = {}): {
  client: HealthcareClient;
  calls: RecordedCall[];
} {
  const mock = makeFetch(responses);
  return { client: createClient({ fetch: mock.fetch, baseDelayMs: 1, ...options }), calls: mock.calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 16 spec operations with unique keys", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(16);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("GET");
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.path.startsWith("/")).toBe(true);
    }
    expect(keys.has("GET /api/articles{mediaTypeExtension}")).toBe(true);
    expect(keys.has("GET /{stateName}{mediaTypeExtension}")).toBe(true);
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS one-to-one with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});

describe("HealthcareClient", () => {
  test("getArticles requests the JSON list endpoint and sends an Accept header", async () => {
    const { client, calls } = clientWith([jsonResponse({ articles: [ARTICLE] })]);
    const result = await client.getArticles({ mediaTypeExtension: ".json" });

    expect(result.articles?.[0]?.title).toBe("How to enroll");
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.accept).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.healthcare.gov");
    expect(url.pathname).toBe("/api/articles.json");
  });

  test("list endpoints omit the extension when none is provided", async () => {
    const { client, calls } = clientWith([jsonResponse({ glossary: [{ id: "g1" }] })]);
    await client.getGlossary();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/glossary");
  });

  test("getPage interpolates and encodes the page name", async () => {
    const { client, calls } = clientWith([jsonResponse(PAGE)]);
    const result = await client.getPage({ pageName: "health coverage", mediaTypeExtension: ".json" });

    expect(result.title).toBe("Health coverage");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/health%20coverage.json");
  });

  test("getStatePage uses the state name path parameter", async () => {
    const { client, calls } = clientWith([jsonResponse({ title: "California", stateurl: "/ca" })]);
    const result = await client.getStatePage({ stateName: "california", mediaTypeExtension: ".json" });

    expect(result.stateurl).toBe("/ca");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/california.json");
  });

  test("Spanish routes resolve to their prefixed paths", async () => {
    const { client, calls } = clientWith([
      jsonResponse({ title: "es page" }),
      jsonResponse({ title: "es question" }),
    ]);
    await client.getSpanishPage({ pageName: "cobertura", mediaTypeExtension: ".json" });
    await client.getSpanishQuestionPage({ pageName: "pregunta", mediaTypeExtension: ".json" });

    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/es/cobertura.json");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/es/question/pregunta.json");
  });

  test("honours a custom base URL", async () => {
    const { client, calls } = clientWith([jsonResponse({ blog: [] })], {
      baseUrl: "https://example.test/prefix",
    });
    await client.getBlog({ mediaTypeExtension: ".json" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/prefix/api/blog.json");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const { client, calls } = clientWith([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ topics: [{ id: "t1" }] }),
    ]);
    const result = await client.getTopics({ mediaTypeExtension: ".json" });
    expect(result.topics?.[0]?.id).toBe("t1");
    expect(calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const { client, calls } = clientWith([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ questions: [] }),
    ]);
    const result = await client.getQuestions();
    expect(result.questions).toEqual([]);
    expect(calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const { client, calls } = clientWith([jsonResponse({ error: "not found" }, 404)]);
    await expect(client.getArticles()).rejects.toBeInstanceOf(ApiError);
    expect(calls.length).toBe(1);
  });

  test("throws ApiError after exhausting retries on persistent 502", async () => {
    const { client, calls } = clientWith(
      [
        jsonResponse({ error: "bad gateway" }, 502),
        jsonResponse({ error: "bad gateway" }, 502),
      ],
      { maxRetries: 1 }
    );
    await expect(client.getStates()).rejects.toBeInstanceOf(ApiError);
    expect(calls.length).toBe(2);
  });

  test("throws on malformed JSON when the server claims JSON", async () => {
    const { client } = clientWith(
      [new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } })],
      { maxRetries: 0 }
    );
    await expect(client.getBlog()).rejects.toThrow("Malformed JSON response");
  });

  test("returns raw text for HTML responses", async () => {
    const { client } = clientWith([htmlResponse("<html>hello</html>")]);
    const result = await client.getPage({ pageName: "home" });
    expect(result as unknown).toBe("<html>hello</html>");
  });

  test("rejects path traversal in page names (SSRF/path injection guard)", async () => {
    const { client, calls } = clientWith([jsonResponse(PAGE)]);
    await expect(client.getPage({ pageName: "../admin" })).rejects.toThrow("Unsafe path parameter");
    await expect(client.getPage({ pageName: "a/b" })).rejects.toThrow("Unsafe path parameter");
    expect(calls.length).toBe(0);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { client } = clientWith([jsonResponse({ articles: [] })], {
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(client.getArticles()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts the request when the caller signal is aborted", async () => {
    const controller = new AbortController();
    const abortingFetch = async (
      _input: RequestInfo | URL,
      init?: RequestInit
    ): Promise<Response> => {
      const signal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        controller.abort();
      });
    };
    const client = createClient({
      fetch: abortingFetch as typeof globalThis.fetch,
      maxRetries: 0,
      baseDelayMs: 1,
    });
    await expect(client.getArticles({ signal: controller.signal })).rejects.toThrow();
  });
});

describe("MCP tool handlers", () => {
  test("list_articles tool validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ articles: [ARTICLE] })]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.operationId === "getArticles");
    expect(tool).toBeDefined();
    if (!tool) return;

    const result = (await tool.handler({ mediaTypeExtension: ".json" })) as {
      articles?: { title?: string }[];
    };
    expect(result.articles?.[0]?.title).toBe("How to enroll");
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/articles.json");
  });

  test("get_state_page tool forwards the state name", async () => {
    const mock = makeFetch([jsonResponse({ title: "Texas" })]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.operationId === "getStatePage");
    if (!tool) throw new Error("getStatePage tool missing");

    const result = (await tool.handler({ stateName: "texas", mediaTypeExtension: ".json" })) as {
      title?: string;
    };
    expect(result.title).toBe("Texas");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/texas.json");
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tool = findTool("get_page");
    if (!tool) throw new Error("get_page tool missing");

    await expect(tool.handler({ pageName: "" })).rejects.toThrow();
    await expect(tool.handler({ pageName: "x", extra: true })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("schemas are strict and reject unknown properties", () => {
    expect(ListQueryInput.safeParse({ unexpected: 1 }).success).toBe(false);
    expect(PageQueryInput.safeParse({ pageName: "a", unexpected: 1 }).success).toBe(false);
    expect(StateQueryInput.safeParse({ stateName: "a", unexpected: 1 }).success).toBe(false);
    expect(PageQueryInput.safeParse({ pageName: "a", mediaTypeExtension: ".xml" }).success).toBe(false);
    expect(PageQueryInput.safeParse({ pageName: "a", mediaTypeExtension: ".json" }).success).toBe(true);
  });
});
