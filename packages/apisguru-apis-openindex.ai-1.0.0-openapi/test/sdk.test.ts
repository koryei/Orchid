import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type QueryResponse,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const QUERY_RESPONSE: QueryResponse = {
  results: [
    {
      query: "what is a vector database",
      results: [
        {
          id: "chunk-1",
          text: "A vector database stores embeddings.",
          metadata: { source: "web", url: "https://example.test/a", keywords: ["vector"] },
          score: 0.87,
        },
      ],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /query"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient.query", () => {
  test("POSTs the JSON body to /query and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESPONSE));
    const client = new OrchidClient({ fetch });
    const result = await client.query({ queries: [{ query: "what is a vector database" }] });
    expect(result).toEqual(QUERY_RESPONSE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://retriever.openindex.ai/query");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      queries: [{ query: "what is a vector database" }],
    });
  });

  test("sends the bearer token and forwards namespace, filters and top_k", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = createClient({ fetch, apiKey: "secret-token" });
    await client.query({
      namespace: "docs",
      queries: [
        {
          query: "refunds",
          top_k: 5,
          filter: { source: "email", start_date: "2024-01-01", keywords: ["billing"] },
        },
      ],
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.namespace).toBe("docs");
    expect(sent.queries[0].top_k).toBe(5);
    expect(sent.queries[0].filter).toEqual({
      source: "email",
      start_date: "2024-01-01",
      keywords: ["billing"],
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json(QUERY_RESPONSE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.query({ queries: [{ query: "x" }] })).resolves.toEqual(QUERY_RESPONSE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.query({ queries: [{ query: "x" }] }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 422 validation errors", async () => {
    const validation = { detail: [{ loc: ["body", "queries"], msg: "field required", type: "value_error" }] };
    const { fetch, calls } = mockFetch(() => json(validation, 422));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.query({ queries: [] })).rejects.toThrow("HTTP 422");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.query({ queries: [{ query: "x" }] })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.query({ queries: [{ query: "x" }] }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/query")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection in the API key", async () => {
    const { fetch } = mockFetch(() => json({ results: [] }));
    const client = new OrchidClient({ fetch, apiKey: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.query({ queries: [{ query: "x" }] })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /query"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("query_documents handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "query_documents");
    if (!tool) {
      throw new Error("query_documents tool missing");
    }
    const result = await tool.handler({ queries: [{ query: "what is a vector database", top_k: 1 }] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(QUERY_RESPONSE);
    expect(JSON.parse(calls[0]?.body ?? "{}").queries[0].top_k).toBe(1);
  });

  test("query_documents handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("query_documents", { queries: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("query_documents", { queries: [{ query: "x" }] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
