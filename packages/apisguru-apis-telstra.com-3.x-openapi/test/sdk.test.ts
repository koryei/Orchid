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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE = "https://products.api.telstra.com/messaging/v3";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /free-trial-numbers",
      "POST /free-trial-numbers",
      "GET /health-check",
      "GET /messages",
      "POST /messages",
      "DELETE /messages/{messageId}",
      "GET /messages/{messageId}",
      "PATCH /messages/{messageId}",
      "PUT /messages/{messageId}",
      "GET /reports",
      "POST /reports/messages",
      "GET /reports/{reportId}",
      "GET /virtual-numbers",
      "POST /virtual-numbers",
      "DELETE /virtual-numbers/{virtual-number}",
      "GET /virtual-numbers/{virtual-number}",
      "PUT /virtual-numbers/{virtual-number}",
      "GET /virtual-numbers/{virtual-number}/optouts",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("healthCheck sends bearer auth and the required Telstra headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "up" }));
    const client = new OrchidClient({ fetch, accessToken: "token-123", apiVersion: "3.1.0" });
    const result = await client.healthCheck();
    expect(result).toEqual({ status: "up" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/health-check`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Telstra-api-version")).toBe("3.1.0");
    expect(calls[0]?.headers.get("Content-Language")).toBe("en-au");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getMessages forwards every query filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ messages: [], paging: {} }));
    const client = createClient({ fetch });
    await client.getMessages({
      limit: 20,
      offset: 40,
      direction: "outgoing",
      status: "delivered",
      filter: "tag1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/messaging/v3/messages");
    expect(url.searchParams.get("limit")).toBe("20");
    expect(url.searchParams.get("offset")).toBe("40");
    expect(url.searchParams.get("direction")).toBe("outgoing");
    expect(url.searchParams.get("status")).toBe("delivered");
    expect(url.searchParams.get("filter")).toBe("tag1");
  });

  test("sendMessages posts a JSON body and returns the created message", async () => {
    const created = { messageId: "1520b774-46b0-4415-a05f-7bcb1c032c59", status: "queued" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.sendMessages({
      to: ["0412345678", "0487654321"],
      from: "0401234567",
      messageContent: "Hello from Orchid",
      tags: ["marketing"],
    });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      to: ["0412345678", "0487654321"],
      from: "0401234567",
      messageContent: "Hello from Orchid",
      tags: ["marketing"],
    });
  });

  test("path parameters are URL encoded and never break the origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ messageId: "x" }));
    const client = new OrchidClient({ fetch });
    await client.getMessageById("a b/c?d");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://products.api.telstra.com");
    expect(url.pathname).toBe("/messaging/v3/messages/a%20b%2Fc%3Fd");
  });

  test("deleteMessageById returns undefined for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteMessageById("abc")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json({ virtualNumbers: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getNumbers()).resolves.toEqual({ virtualNumbers: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "INTERNAL_SERVER_ERR" }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getReports().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: "INTERNAL_SERVER_ERR" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "TOKEN_INVALID" }] }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTrialNumbers()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.healthCheck()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getNumbers({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "ftp://evil.test" });
    expect(() => client.buildUrl("/messages")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Injected": "value\r\nX-Evil: 1" },
    });
    await expect(client.healthCheck()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("health_check handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ status: "up" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "health_check");
    if (!tool) {
      throw new Error("health_check tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"status\":\"up\"}");
  });

  test("get_message handler passes the path parameter through", async () => {
    const { fetch, calls } = mockFetch(() => json({ messageId: "1520b774" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_message", { messageId: "1520b774" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe(`${BASE}/messages/1520b774`);
  });

  test("validation failures and HTTP failures both return tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: "TOKEN_INVALID" }] }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("assign_virtual_number", { body: { tags: [] } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_trial_numbers", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-telstra.com-3.x-openapi");
  });
});
