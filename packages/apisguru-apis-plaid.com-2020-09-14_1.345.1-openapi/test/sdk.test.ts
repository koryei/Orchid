import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, ToolInputSchema, createMcpServer, createMcpTools, toolName } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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
  test("is unique and fully populated", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.path.startsWith("/"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("call posts JSON to the endpoint path with Plaid headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ accounts: [], request_id: "abc" }));
    const client = new OrchidClient({ fetch, clientId: "cid", secret: "shh", plaidVersion: "2020-09-14" });
    const result = await client.call("accountsGet", { access_token: "tok" });
    expect(result).toEqual({ accounts: [], request_id: "abc" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://production.plaid.com/accounts/get");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("PLAID-CLIENT-ID")).toBe("cid");
    expect(calls[0]?.headers.get("PLAID-SECRET")).toBe("shh");
    expect(calls[0]?.headers.get("Plaid-Version")).toBe("2020-09-14");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ access_token: "tok" });
  });

  test("callPath dispatches on method and path", async () => {
    const { fetch, calls } = mockFetch(() => json({ link_token: "link-sandbox-1" }));
    const client = createClient({ fetch, baseUrl: "https://sandbox.plaid.com/" });
    const result = await client.callPath<{ link_token: string }>("post", "/link/token/create", {
      client_name: "Orchid",
    });
    expect(result.link_token).toBe("link-sandbox-1");
    expect(calls[0]?.url).toBe("https://sandbox.plaid.com/link/token/create");
  });

  test("unknown operations are rejected before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("doesNotExist")).rejects.toThrow("Unknown operationId");
    await expect(client.callPath("DELETE", "/accounts/get")).rejects.toThrow("Unknown endpoint");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error_message: "slow down" }, 429, { "Retry-After": "0" }) : json({ item: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("itemGet", { access_token: "tok" })).resolves.toEqual({ item: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error_message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("itemGet", {}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error_message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error_code: "INVALID_API_KEYS" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("institutionsGet", { count: 1 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("categoriesGet", {})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call("itemGet", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/item/get")).toThrow(
      "Unsupported protocol"
    );
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(injected.call("itemGet", {})).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are stable and derived from the OpenAPI path", () => {
    expect(toolName({ method: "POST", path: "/accounts/get", operationId: "accountsGet" })).toBe(
      "post_accounts_get"
    );
    expect(
      toolName({ method: "POST", path: "/sandbox/transfer/test_clock/list", operationId: "x" })
    ).toBe("post_sandbox_transfer_test_clock_list");
  });

  test("tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ item: { item_id: "item-1" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.path === "/item/get");
    if (!tool) {
      throw new Error("item/get tool missing");
    }
    const result = await tool.handler({ body: { access_token: "tok" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"item":{"item_id":"item-1"}}');
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error_code: "INVALID_API_KEYS" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("post_item_get", { body: "nope" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("post_item_get", { body: { access_token: "tok" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("ToolInputSchema defaults the body to an empty object", () => {
    const parsed = ToolInputSchema.parse({});
    expect(parsed.body).toEqual({});
    expect(ToolInputSchema.safeParse({ body: {}, extra: 1 }).success).toBe(false);
  });
});
