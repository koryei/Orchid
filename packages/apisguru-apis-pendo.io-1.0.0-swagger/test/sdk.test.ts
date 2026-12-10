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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /accounts");
    expect(keys).toContain("DELETE /accounts/{id}");
    expect(keys).toContain("POST /accounts/{id}/tags");
    expect(keys).toContain("GET /health-check/ping");
    expect(keys).toContain("POST /vendor_users");
    expect(keys).toContain("POST /votes");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAccounts sends the auth-token header and query parameters", async () => {
    const accounts = [{ id: "1", name: "Acme", is_paying: true, monthly_value: 100 }];
    const { fetch, calls } = mockFetch(() => json(accounts));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.listAccounts({ limit: 5, order_by: "name", order_dir: "asc" });
    expect(result).toEqual(accounts);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.feedback.eu.pendo.io");
    expect(url.pathname).toBe("/accounts");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("order_by")).toBe("name");
    expect(url.searchParams.get("order_dir")).toBe("asc");
    expect(calls[0]?.headers.get("auth-token")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("authMode query puts the key in the auth-token query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, apiKey: "query-key", authMode: "query" });
    await client.listVotes({ positive: true, limit: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("auth-token")).toBe("query-key");
    expect(calls[0]?.headers.get("auth-token")).toBeNull();
    expect(url.searchParams.get("positive")).toBe("true");
  });

  test("the health check hits its path without sending credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok" }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    await client.healthCheckPing();
    expect(calls[0]?.url).toBe("https://api.feedback.eu.pendo.io/health-check/ping");
    expect(calls[0]?.headers.get("auth-token")).toBeNull();
  });

  test("getAccount encodes the path id and decodes the JSON body", async () => {
    const account = { id: "42", name: "Acme", status: "paying" };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch });
    const result = await client.getAccount(42);
    expect(result).toEqual(account);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.feedback.eu.pendo.io/accounts/42");
  });

  test("updateAccount serializes the body as JSON with a content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.updateAccount(7, { name: "Renamed", status: "prospect", monthly_value: 12.5 });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "Renamed",
      status: "prospect",
      monthly_value: 12.5,
    });
  });

  test("setUserTags posts the tag array verbatim", async () => {
    const tags = ["Foo", { Color: ["Red", "Yellow"] }];
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.setUserTags(3, tags);
    expect(calls[0]?.url).toBe("https://api.feedback.eu.pendo.io/users/3/tags");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual(tags);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUser(1)).resolves.toEqual({ id: "1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listFeatures().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAccounts()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listComments({ case_id: 1 })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getFeature(1, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/accounts")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json([]));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(injected.listAccounts()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_accounts handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "1", name: "Acme" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_accounts");
    if (!tool) {
      throw new Error("list_accounts tool missing");
    }
    const result = await tool.handler({ limit: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"1\",\"name\":\"Acme\"}]");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("2");
  });

  test("search_features validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_features", { scope: "case", q: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("search_features", { scope: "feature", q: "dark mode" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("set_feature_tags rejects too-short tags and forwards valid ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("set_feature_tags", { id: 1, tags: ["x"] });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("set_feature_tags", { id: 1, tags: ["Foo", "Bar"] });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual(["Foo", "Bar"]);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
    expect(server.name).toBe("apisguru-apis-pendo.io-1.0.0-swagger");
  });
});
