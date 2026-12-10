import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, callInputSchema, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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
  test("lists 428 unique operations with non-empty operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(428);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(428);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.path.startsWith("/"))).toBe(true);
  });

  test("includes representative operations across the API surface", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.has("POST /oauth/token")).toBe(true);
    expect(keys.has("GET /v1/accounts/{account-key}")).toBe(true);
    expect(keys.has("POST /v1/subscriptions")).toBe(true);
    expect(keys.has("DELETE /events/event-triggers/{id}")).toBe(true);
    expect(keys.has("PATCH /workflows/{workflow_id}")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("call() resolves an operation by id and expands path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "2c92", name: "Acme" }));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const account = await client.call("GET_Account", { "account-key": "A-00000001" });
    expect(account).toEqual({ id: "2c92", name: "Acme" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://rest.zuora.com/v1/accounts/A-00000001");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("POST operations serialize the JSON body and set Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true, accountNumber: "A-1" }));
    const client = createClient({ fetch });
    await client.call("POST_Account", {}, { body: { name: "Acme", currency: "USD" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://rest.zuora.com/v1/accounts");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ name: "Acme", currency: "USD" });
  });

  test("query parameters are appended and empty values dropped", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.call("GET_AllOrders", {}, { query: { page: 2, pageSize: 10, empty: "", none: undefined } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/orders");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("none")).toBe(false);
  });

  test("all multi-segment path templates are expanded", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.call("GET_RefundItemPart", {
      refundId: "r 1",
      refundpartid: "p2",
      itempartid: "i3",
    });
    expect(calls[0]?.url).toBe("https://example.test/api/v1/refunds/r%201/parts/p2/itemparts/i3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "x" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET_Payment", { paymentId: "p1" })).resolves.toEqual({ id: "x" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GET_Entities").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("GET_Workflows")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET_Entities")).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for empty 204 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.call("DELETE_EventTrigger", { id: "abc" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("GET_Entities", {}, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/entities")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/v1/accounts/{account-key}")).toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.call("GET_Entities")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(428);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("schema accepts typed path params, query values, and arbitrary bodies", () => {
    expect(callInputSchema.safeParse({ pathParams: { id: "x" }, query: { page: 1 }, body: { a: 1 } }).success).toBe(true);
    expect(callInputSchema.safeParse({ query: { nested: { a: 1 } } }).success).toBe(false);
    expect(callInputSchema.safeParse(undefined).success).toBe(false);
  });

  test("tool handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "e1" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "GET_Entities");
    if (!tool) {
      throw new Error("GET_Entities tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"e1\"}]");
    expect(calls[0]?.url).toBe("https://rest.zuora.com/v1/entities");
  });

  test("tool handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const accountTool = MCP_TOOLS.find((entry) => entry.operationId === "GET_Account");
    if (!accountTool) {
      throw new Error("GET_Account tool missing");
    }
    const invalid = await server.callTool(accountTool.name, { pathParams: { "account-key": true } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(accountTool.name, { pathParams: { "account-key": "A-1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listing every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(428);
  });
});
