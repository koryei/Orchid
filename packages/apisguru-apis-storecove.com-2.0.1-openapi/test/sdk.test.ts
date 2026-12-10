import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, StorecoveClient, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(29);
    expect(new Set(keys).size).toBe(29);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys).toContain("POST /document_submissions");
    expect(keys).toContain("GET /webhook_instances/");
  });
});

describe("StorecoveClient", () => {
  test("sends the bearer token and hits the webhook queue endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ guid: "abc", body: "{}" }));
    const client = new StorecoveClient({ fetch, apiKey: "secret-token" });
    const instance = await client.getWebhookInstances();
    expect(instance).toEqual({ guid: "abc", body: "{}" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.storecove.com/api/v2/webhook_instances/");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("posts JSON bodies and percent-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ guid: "d0e1" }));
    const client = createClient({ fetch });
    const result = await client.createDocumentSubmission({ document: { documentType: "invoice" } });
    expect(result).toEqual({ guid: "d0e1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.storecove.com/api/v2/document_submissions");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ document: { documentType: "invoice" } });

    const { fetch: fetch2, calls: calls2 } = mockFetch(() => json({}));
    const client2 = new StorecoveClient({ fetch: fetch2 });
    await client2.showDocumentSubmissionEvidence("a b", "clearing");
    expect(calls2[0]?.url).toBe("https://api.storecove.com/api/v2/document_submissions/a%20b/evidence/clearing");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new StorecoveClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.deleteWebhookInstance("../../admin")).rejects.toThrow("Invalid path parameter");
  });

  test("forwards query parameters for purchase invoices", async () => {
    const { fetch, calls } = mockFetch(() => json({ guid: "g" }));
    const client = new StorecoveClient({ fetch });
    await client.getPurchaseInvoice("0000-uuid", "ubl", "2.0");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/purchase_invoices/0000-uuid/ubl");
    expect(url.searchParams.get("pmv")).toBe("2.0");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ guid: "ok" })
    );
    const client = new StorecoveClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getWebhookInstances()).resolves.toEqual({ guid: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new StorecoveClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWebhookInstances().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new StorecoveClient({ fetch, maxRetries: 3 });
    await expect(client.discoveryIdentifiers()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new StorecoveClient({ fetch, maxRetries: 0 });
    await expect(client.discoveryIdentifiers()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects invalid protocols and CRLF header injection", async () => {
    expect(() => new StorecoveClient({ baseUrl: "ftp://example.test" }).buildUrl("/legal_entities")).toThrow(
      "Unsupported protocol"
    );
    const client = new StorecoveClient({ apiKey: "bad\r\nInjected: 1", fetch: mockFetch(() => json({})).fetch });
    await expect(client.getWebhookInstances()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new StorecoveClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getWebhookInstances({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(29);
    expect(new Set(keys).size).toBe(29);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_webhook_instances handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ guid: "w1" }));
    const tools = createMcpTools(new StorecoveClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_webhook_instances");
    if (!tool) {
      throw new Error("get_webhook_instances tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"guid":"w1"}');
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new StorecoveClient({ fetch }));
    const invalid = await server.callTool("get_legal_entity", { id: "not-a-number" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_legal_entity", { id: 7 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete_webhook_instance issues a DELETE and returns a null result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new StorecoveClient({ fetch }));
    const result = await server.callTool("delete_webhook_instance", { guid: "g-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.storecove.com/api/v2/webhook_instances/g-1");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new StorecoveClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(29);
  });
});
