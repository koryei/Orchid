import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  operationIdFor,
  pathParamNames,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

function captureError(fn: () => unknown): Error {
  try {
    fn();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the function to throw");
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(400);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(keys).toContain("GET /v1/account");
    expect(keys).toContain("POST /v1/charges/{charge}/capture");
    expect(keys).toContain("DELETE /v1/accounts/{account}");
  });
});

describe("OrchidClient", () => {
  test("get sends the bearer token and decodes a JSON object", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "acct_123", object: "account" }));
    const client = new OrchidClient({ fetch, apiKey: "sk_test_123" });
    const account = await client.get<{ id: string }>("/v1/account", { query: { expand: "a,b" } });
    expect(account.id).toBe("acct_123");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.stripe.com");
    expect(url.pathname).toBe("/v1/account");
    expect(url.searchParams.get("expand")).toBe("a,b");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer sk_test_123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("post fills path params and form-encodes nested bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "ch_1" }));
    const client = createClient({ fetch });
    const charge = await client.post<{ id: string }>("/v1/charges/{charge}/capture", {
      path: { charge: "ch_1" },
      body: { amount: 500, metadata: { order: "42" }, expand: ["a", "b"] },
    });
    expect(charge.id).toBe("ch_1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/charges/ch_1/capture");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("amount")).toBe("500");
    expect(body.get("metadata[order]")).toBe("42");
    expect(body.getAll("expand[]")).toEqual(["a", "b"]);
  });

  test("delete omits a request body and returns the deleted envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "cu_1", deleted: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.delete<{ deleted: boolean }>("/v1/customers/{customer}", {
      path: { customer: "cu_1" },
    });
    expect(result.deleted).toBe(true);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
  });

  test("request dispatches an arbitrary method/path pair", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.request("GET", "/v1/refunds", { query: { limit: 3 } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/refunds");
    expect(url.searchParams.get("limit")).toBe("3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json({ id: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get("/v1/balance")).resolves.toEqual({ id: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get("/v1/balance").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get("/v1/charges")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get("/v1/charges")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get("/v1/charges", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and appends query parameters", () => {
    const protocolError = captureError(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/charges"));
    expect(protocolError.message).toContain("Unsupported protocol");
    expect(new OrchidClient().buildUrl("/v1/charges", { a: "b" }).searchParams.get("a")).toBe("b");
  });

  test("path helpers encode parameters and derive operation ids", () => {
    expect(pathParamNames("/v1/accounts/{account}/people/{person}")).toEqual(["account", "person"]);
    expect(fillPath("/v1/accounts/{account}", { account: "acct_1" })).toBe("/v1/accounts/acct_1");
    expect(fillPath("/v1/accounts/{account}", { account: "a/b c" })).toBe("/v1/accounts/a%2Fb%20c");
    const missing = captureError(() => fillPath("/v1/accounts/{account}", {}));
    expect(missing.message).toContain("Missing path parameter");
    expect(operationIdFor("GET", "/v1/accounts/{account}/persons")).toBe("getV1AccountsAccountPersons");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameters are required by the input schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/v1/charges/{charge}/capture");
    if (!tool) {
      throw new Error("capture tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ charge: "ch_1", body: { amount: 100 } }).success).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "acct_1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.method === "GET" && entry.path === "/v1/account");
    if (!tool) {
      throw new Error("account tool missing");
    }
    const result = await tool.handler({ query: { expand: "x" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"acct_1\"}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("expand")).toBe("x");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("postV1Charges", { unknownField: 1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("getV1Charges", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-stripe.com-2022-11-15-openapi");
  });
});
