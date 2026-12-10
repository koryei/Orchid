import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  sanitizeHeaderValue,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual(["GET /docs/$count"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("DocumentsProxy_Count");
  });
});

describe("OrchidClient", () => {
  test("documentsProxyCount hits /docs/$count with api-version and returns the count", async () => {
    const { fetch, calls } = mockFetch(() => json(42));
    const client = new OrchidClient({ fetch });
    const result = await client.documentsProxyCount();
    expect(result).toBe(42);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/docs/$count");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards client-request-id and the api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(7));
    const client = createClient({ fetch, accessToken: "admin-key", authScheme: "api-key" });
    const requestId = "8d1b4a1e-1f2a-4c3d-9e8f-0a1b2c3d4e5f";
    const result = await client.documentsProxyCount({ apiVersion: "2016-09-01", clientRequestId: requestId });
    expect(result).toBe(7);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.headers.get("client-request-id")).toBe(requestId);
    expect(calls[0]?.headers.get("Authorization")).toBe("api-key admin-key");
  });

  test("parses a string count payload and rejects a malformed one", async () => {
    const okClient = new OrchidClient({ fetch: mockFetch(() => json("13")).fetch });
    await expect(okClient.documentsProxyCount()).resolves.toBe(13);

    const badClient = new OrchidClient({ fetch: mockFetch(() => json({ value: 1 })).fetch });
    const error = await badClient.documentsProxyCount().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed document count response");
    }
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(5)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.documentsProxyCount()).resolves.toBe(5);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.documentsProxyCount().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.documentsProxyCount()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.documentsProxyCount()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols, CRLF header injection and path traversal", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/docs/$count")
    ).toThrow("Unsupported protocol");
    expect(() => sanitizeHeaderValue("value\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    const client = new OrchidClient({ baseUrl: "https://azure.local" });
    const url = client.buildUrl("/docs/../docs/$count");
    expect(url.pathname).toBe("/docs/$count");
    expect(url.origin).toBe("https://azure.local");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.documentsProxyCount({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /docs/$count"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("documents_proxy_count handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(99));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "documents_proxy_count");
    if (!tool) {
      throw new Error("documents_proxy_count tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("99");
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 404, message: "index not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("documents_proxy_count", { clientRequestId: "not-a-uuid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("documents_proxy_count", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("lists tools and rejects unknown tool names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(3)).fetch }));
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("documents_proxy_count");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
