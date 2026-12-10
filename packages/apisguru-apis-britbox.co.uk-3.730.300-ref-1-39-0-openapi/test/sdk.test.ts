import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /account");
    expect(keys).toContain("PATCH /account");
    expect(keys).toContain("DELETE /account/billing/methods/{id}");
    expect(keys).toContain("GET /itv/plans/{platform}");
    expect(keys).toContain("POST /verify-email");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAppConfig hits /config and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ general: { currencyCode: "GBP" } }));
    const client = new OrchidClient({ fetch });
    const config = await client.getAppConfig<{ general: { currencyCode: string } }>();
    expect(config.general.currencyCode).toBe("GBP");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.britbox.co.uk/api/config");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("attaches the bearer token and sends JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "token", type: "UserAccount" }));
    const client = createClient({ fetch, token: "secret-token" });
    const result = await client.refreshToken<{ value: string }>({ token: "old" });
    expect(result.value).toBe("token");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ token: "old" }));
  });

  test("substitutes and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "a b/c" }));
    const client = new OrchidClient({ fetch });
    await client.getItem("a b/c", { expand: "all" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/items/a%20b%2Fc");
    expect(url.searchParams.get("expand")).toBe("all");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("GET", "/items/{id}/related")).rejects.toThrow("Missing path parameter: id");
    expect(calls).toHaveLength(0);
  });

  test("serialises array query parameters as comma separated values", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getLists(["14354", "65473"], { ff: ["all", "idp"], page_size: 30 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("ids")).toBe("14354,65473");
    expect(url.searchParams.get("ff")).toBe("all,idp");
    expect(url.searchParams.get("page_size")).toBe("30");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAccount()).resolves.toEqual({ id: "1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAccount().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAccount()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAccount()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAccount({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/account")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ baseUrl: "https://example.test", headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.getAccount({}, {})).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("account tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "acc-1", profiles: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getAccount");
    if (!tool) {
      throw new Error("getAccount tool missing");
    }
    const result = await tool.handler({ query: { lang: "en" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"acc-1\",\"profiles\":[]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("lang")).toBe("en");
  });

  test("path parameter tool reaches the templated endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "item-9" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_item", { pathParams: { id: "item-9" } });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/items/item-9");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_account", { pathParams: { id: 5 }, unknownKey: 1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_account", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
