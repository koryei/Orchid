import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  BASE_URL,
  COUNT_PATH,
  DOCUMENT_COUNT,
  FIRST_INDEXING_RESULT,
  INDEXING_RESULTS,
  REQUEST_ID,
  SEARCH_KEY,
  SEARCH_PAYLOAD,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([`GET ${COUNT_PATH}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("DocumentsProxy_Count");
  });
});

describe("OrchidClient", () => {
  test("countDocuments calls GET /docs/$count with api-version and api-key", async () => {
    const { fetch, calls } = mockFetch(() => json(DOCUMENT_COUNT));
    const client = new OrchidClient({ fetch, accessToken: SEARCH_KEY });
    const result = await client.countDocuments();
    expect(result).toBe(DOCUMENT_COUNT);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe(BASE_URL);
    expect(calls[0]?.url.pathname).toBe(COUNT_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("api-key")).toBe(SEARCH_KEY);
    expect(calls[0]?.body).toBeUndefined();
  });

  test("parses a bare numeric body and forwards client-request-id", async () => {
    const { fetch, calls } = mockFetch(() => new Response("17", { status: 200 }));
    const client = createClient({ fetch });
    const result = await client.countDocuments({ clientRequestId: REQUEST_ID });
    expect(result).toBe(17);
    expect(calls[0]?.headers.get("client-request-id")).toBe(REQUEST_ID);
  });

  test("rejects a non-UUID client-request-id before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json(DOCUMENT_COUNT));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.countDocuments({ clientRequestId: "not-a-uuid" })).rejects.toThrow(
      "clientRequestId must be a UUID"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(DOCUMENT_COUNT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.countDocuments()).resolves.toBe(DOCUMENT_COUNT);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.countDocuments().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.countDocuments()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.countDocuments()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks traversal, missing parameters, CRLF headers and non-http base URLs", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/docs/{documentKey}", { documentKey: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/docs/{documentKey}", { documentKey: "" })).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl(COUNT_PATH)).toThrow("Unsupported protocol");
    const credentialClient = new OrchidClient({ baseUrl: "https://user:pass@example.test" });
    expect(() => credentialClient.buildUrl(COUNT_PATH)).toThrow("Credentials in the base URL are not allowed");
    const { fetch, calls } = mockFetch(() => json(DOCUMENT_COUNT));
    const crlfClient = new OrchidClient({ fetch, headers: { "x-trace": "a\r\nInjected: 1" } });
    await expect(crlfClient.countDocuments()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  describe("typed payloads", () => {
    test("indexing results and search payloads keep their shapes", () => {
      expect(INDEXING_RESULTS.value).toHaveLength(2);
      expect(FIRST_INDEXING_RESULT.statusCode).toBe(201);
      expect(SEARCH_PAYLOAD.searchMode).toBe("all");
    });
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.countDocuments({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(DOCUMENT_COUNT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.countDocuments();
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("api-key")).toBe("token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("GET");
      expect(tool.path).toBe(COUNT_PATH);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(SDK_ENDPOINTS.map((entry) => entry.operationId));
  });

  test("documents_proxy_count handler executes the SDK call and returns text", async () => {
    const { fetch, calls } = mockFetch(() => json(DOCUMENT_COUNT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "documents_proxy_count");
    if (!tool) {
      throw new Error("documents_proxy_count tool missing");
    }
    const result = await tool.handler({ apiVersion: API_VERSION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(String(DOCUMENT_COUNT));
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
  });

  test("callTool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("documents_proxy_count", { clientRequestId: "nope" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("documents_proxy_count", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.listTools()[0]?.name).toBe("documents_proxy_count");
  });
});
