import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, SemantriaClient, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(41);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(41);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("SemantriaClient", () => {
  test("getStatus resolves the content_type path parameter and credentials", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ api_version: "4.0", service_status: "available", supported_languages: ["English"] })
    );
    const client = createClient({ fetch, apiKey: "k", apiSecret: "s" });
    const status = await client.getStatus();
    expect(status.api_version).toBe("4.0");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/status.json");
    expect(url.searchParams.get("key")).toBe("k");
    expect(url.searchParams.get("secret")).toBe("s");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getStatistic forwards config id, interval and custom content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "user@example.com", overall_calls: 7 }));
    const client = new SemantriaClient({ fetch });
    const stats = await client.getStatistic({ configId: "cfg-1", interval: "week", contentType: "xml" });
    expect(stats.overall_calls).toBe(7);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/statistics.xml");
    expect(url.searchParams.get("config_id")).toBe("cfg-1");
    expect(url.searchParams.get("interval")).toBe("week");
  });

  test("receiveDocumentAnalyticData serializes the document_id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "doc 1", status: "processed" }));
    const client = new SemantriaClient({ fetch });
    const doc = await client.receiveDocumentAnalyticData("doc 1", { configId: "cfg-2" });
    expect(doc.status).toBe("processed");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/document/doc%201.json");
    expect(url.searchParams.get("config_id")).toBe("cfg-2");
  });

  test("queueDocument sends the JSON payload with a content type header", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "d1", status: "queued" }));
    const client = new SemantriaClient({ fetch });
    await client.queueDocument({ id: "d1", text: "great product" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "d1", text: "great product" });
  });

  test("retrieveProcessedCollections parses the collection results", async () => {
    const { fetch } = mockFetch(() => json([{ id: "c1", status: "processed" }]));
    const client = new SemantriaClient({ fetch });
    const collections = await client.retrieveProcessedCollections();
    expect(collections).toHaveLength(1);
    expect(collections[0]?.id).toBe("c1");
  });

  test("XML content type responses are returned as text", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response("<status><api_version>4.0</api_version></status>", {
          status: 200,
          headers: { "Content-Type": "application/xml" },
        })
    );
    const client = new SemantriaClient({ fetch });
    const result = await client.getStatus({ contentType: "xml" });
    expect(typeof result).toBe("string");
    expect(String(result)).toContain("api_version");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: "b1" }])
    );
    const client = new SemantriaClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBlacklist()).resolves.toEqual([{ id: "b1" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new SemantriaClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getQueries().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new SemantriaClient({ fetch, maxRetries: 3 });
    await expect(client.getSubscription()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SemantriaClient({ fetch, maxRetries: 0 });
    await expect(client.getFeatures()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SemantriaClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTaxonomy({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs and unsafe path parameters", () => {
    expect(() =>
      new SemantriaClient({ baseUrl: "ftp://example.test" }).buildUrl("/status.{content_type}", {
        content_type: "json",
      })
    ).toThrow("Unsupported protocol");
    const client = new SemantriaClient();
    expect(() =>
      client.buildUrl("/document/{document_id}.{content_type}", {
        document_id: "../admin",
        content_type: "json",
      })
    ).toThrow("Invalid path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(41);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(41);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_status handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ api_version: "4.0" }));
    const tools = createMcpTools(new SemantriaClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_status");
    if (!tool) {
      throw new Error("get_status tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"api_version":"4.0"}');
  });

  test("queue_document validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new SemantriaClient({ fetch }));
    const invalid = await server.callTool("queue_document", { document: { id: "", text: "" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("queue_document", { document: { id: "d1", text: "hello" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new SemantriaClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(41);
  });
});
