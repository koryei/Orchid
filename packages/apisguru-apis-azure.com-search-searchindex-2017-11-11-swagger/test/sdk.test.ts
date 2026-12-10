import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("documentsProxyCount hits /docs/$count with api-version and returns the count", async () => {
    const { fetch, calls } = mockFetch(() => json(427));
    const client = new OrchidClient({ fetch });
    const total = await client.documentsProxyCount();
    expect(total).toBe(427);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://none.search.windows.net");
    expect(url.pathname).toBe("/indexes('none')/docs/$count");
    expect(url.searchParams.get("api-version")).toBe("2017-11-11");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("builds the base URL from the server template and sends api-key plus client-request-id", async () => {
    const { fetch, calls } = mockFetch(() => json(12));
    const client = createClient({
      fetch,
      searchServiceName: "my-service",
      indexName: "hotels",
      apiKey: "secret-key",
    });
    const total = await client.documentsProxyCount({
      clientRequestId: "9f1c2b6e-1f2a-4c4d-8b4f-6a1b2c3d4e5f",
      apiVersion: "2017-11-11",
    });
    expect(total).toBe(12);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://my-service.search.windows.net");
    expect(url.pathname).toBe("/indexes('hotels')/docs/$count");
    expect(calls[0]?.headers.get("api-key")).toBe("secret-key");
    expect(calls[0]?.headers.get("client-request-id")).toBe("9f1c2b6e-1f2a-4c4d-8b4f-6a1b2c3d4e5f");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(3));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.documentsProxyCount();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(9)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.documentsProxyCount()).resolves.toBe(9);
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
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.documentsProxyCount()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and non-numeric counts on a successful response", async () => {
    const malformed = new OrchidClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })).fetch,
      maxRetries: 0,
    });
    await expect(malformed.documentsProxyCount()).rejects.toThrow("Malformed JSON response");

    const wrongShape = new OrchidClient({
      fetch: mockFetch(() => json({ value: 1 })).fetch,
      maxRetries: 0,
    });
    await expect(wrongShape.documentsProxyCount()).rejects.toThrow("Malformed document count response");
  });

  test("rejects unsupported protocols and missing server variables", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/docs/$count")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ searchServiceName: "" })).toThrow("Missing required path parameter");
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
    const { fetch } = mockFetch(() => json(427));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "documents_proxy_count");
    if (!tool) {
      throw new Error("documents_proxy_count tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("427");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("documents_proxy_count", { clientRequestId: "not-a-uuid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("documents_proxy_count", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("returns serialized data, lists tools, and errors on unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(7)).fetch }));
    const ok = await server.callTool("documents_proxy_count", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("7");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
