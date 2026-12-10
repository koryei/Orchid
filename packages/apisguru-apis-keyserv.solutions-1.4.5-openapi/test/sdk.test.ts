import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type KeyView,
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
    const rawBody = init?.body;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof rawBody === "string" ? rawBody : undefined,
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

const SERIAL = "7f1f0a3c-1d2b-4c5e-8a9b-0c1d2e3f4a5b";

const keyView: KeyView = {
  action: "http",
  callbackOnModify: false,
  callbackUrl: "https://example.test/hook",
  commenced: "2024-01-01T00:00:00Z",
  created: "2024-01-01T00:00:00Z",
  current: true,
  frequency: "1h",
  name: "primary",
  serial: SERIAL,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("GET /v1/KeysApi/Current/{serial}");
    expect(keys).toContain("PATCH /v1/ProductsApi");
    expect(keys).toContain("POST /v1/ProductsApi/{serial}");
    expect(keys).toContain("DELETE /v1/SubscriptionsApi/{serial}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("keysApiCurrent hits the templated path and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ current: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.keysApiCurrent(SERIAL);
    expect(result).toEqual({ current: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`https://keyserv.solutions/v1/KeysApi/Current/${SERIAL}`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("keysApiCustom returns the raw binary payload", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(new Uint8Array([1, 2, 3]), {
          status: 200,
          headers: { "Content-Type": "application/octet-stream" },
        })
    );
    const client = createClient({ fetch });
    const buffer = await client.keysApiCustom(SERIAL);
    expect(Array.from(new Uint8Array(buffer))).toEqual([1, 2, 3]);
    expect(calls[0]?.headers.get("Accept")).toBe("application/octet-stream");
  });

  test("productsApiFind sends JSON body and page query", async () => {
    const { fetch, calls } = mockFetch(() => json({ serial: SERIAL, name: "widget" }));
    const client = new OrchidClient({ fetch });
    const result = await client.productsApiFind({ key: "abc", serial: SERIAL }, { page: 3 });
    expect(result).toEqual({ serial: SERIAL, name: "widget" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/ProductsApi/Find");
    expect(url.searchParams.get("page")).toBe("3");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ key: "abc", serial: SERIAL });
  });

  test("productsApiDeleteProduct forwards X-Api-Key from options", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.productsApiDeleteProduct(SERIAL);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("client-key");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/ProductsApi/${SERIAL}`);
  });

  test("subscriptionsApiDeleteSubscription encodes keep query and per-call key", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.subscriptionsApiDeleteSubscription2(SERIAL, false, { apiKey: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("keep")).toBe("false");
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("call-key");
  });

  test("subscriptionsApiSave returns the created key view", async () => {
    const { fetch } = mockFetch(() => json(keyView, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.subscriptionsApiSave({
      action: "http",
      frequency: "1h",
      name: "primary",
    });
    expect(created).toEqual(keyView);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ count: 2 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.productsApiCount({ key: "abc" })).resolves.toEqual({ count: 2 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.keysApiExpiry(SERIAL).catch((err: unknown) => err);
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
    await expect(client.keysApiFind(SERIAL)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.keysApiFind(SERIAL)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.keysApiExpiry(SERIAL, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/ProductsApi")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.keysApiCurrent(SERIAL)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(24);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(24);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("keys_api_find handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(keyView));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "keys_api_find");
    if (!tool) {
      throw new Error("keys_api_find tool missing");
    }
    const result = await tool.handler({ serial: SERIAL });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(keyView);
    expect(calls).toHaveLength(1);
  });

  test("products_api_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("products_api_list", { page: "nope" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("products_api_list", { apiCreds: { key: "abc" }, page: 0 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("subscriptions_api_disable handler surfaces a 204 as null", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("subscriptions_api_disable", {
      apiCreds: { key: "abc", serial: SERIAL },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
  });
});
