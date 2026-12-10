import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const categoriesPayload = {
  success: { total: "7", start: 0, limit: 10 },
  contents: [
    [
      { name: "shakespeare", title: "Random Shakespearean Curse Generator", description: "Curses." },
      { name: "pirate-insult", title: "Pirate Insult Generator", description: "Arrr." },
    ],
  ],
};

const generatePayload = {
  success: { total: null, limit: 3 },
  contents: {
    category: "shakespeare",
    taunts: ["Thou infectious hasty-witted mammet!", "Thou reeky ill-breeding scullion!"],
  },
  copyright: "https://fungenerators.com/",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /taunt/categories",
      "GET /taunt/generate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTauntCategories decodes the category envelope and forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json(categoriesPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.getTauntCategories({ start: 0, limit: 10 });
    expect(result.contents?.[0]?.[0]?.name).toBe("shakespeare");
    expect(result.success?.total).toBe("7");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.fungenerators.com");
    expect(url.pathname).toBe("/taunt/categories");
    expect(url.searchParams.get("start")).toBe("0");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("generateTaunts sends category and limit and returns taunts", async () => {
    const { fetch, calls } = mockFetch(() => json(generatePayload));
    const client = createClient({ fetch });
    const result = await client.generateTaunts({ category: "shakespeare", limit: 3 });
    expect(result.contents?.taunts).toHaveLength(2);
    expect(result.contents?.category).toBe("shakespeare");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/taunt/generate");
    expect(url.searchParams.get("category")).toBe("shakespeare");
    expect(url.searchParams.get("limit")).toBe("3");
  });

  test("sends the API secret header and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(generatePayload));
    const client = new OrchidClient({ fetch, apiSecret: "secret-value", baseUrl: "https://example.test/api/" });
    await client.generateTaunts({ category: "scottish" });
    expect(calls[0]?.headers.get("X-Fungenerators-Api-Secret")).toBe("secret-value");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/taunt/generate");
    expect(url.searchParams.get("limit")).toBeNull();
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(categoriesPayload));
    const client = new OrchidClient({ fetch });
    await client.getTauntCategories({ start: undefined, limit: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json(categoriesPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getTauntCategories();
    expect(result.success?.limit).toBe(10);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 503, message: "down" } }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTauntCategories().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("surfaces 401 unauthorized without retrying", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 401, message: "Unauthorized" } }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.generateTaunts({ category: "shakespeare" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTauntCategories()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTauntCategories({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/taunt/categories")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(categoriesPayload));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getTauntCategories()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /taunt/categories", "GET /taunt/generate"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_taunt_categories handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(categoriesPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_taunt_categories");
    if (!tool) {
      throw new Error("list_taunt_categories tool missing");
    }
    const result = await tool.handler({ limit: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("shakespeare");
  });

  test("generate_taunts handler validates input and forwards category", async () => {
    const { fetch, calls } = mockFetch(() => json(generatePayload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("generate_taunts", { category: 5 });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("generate_taunts", {});
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("generate_taunts", { category: "pirate-insult", limit: 5 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("category")).toBe("pirate-insult");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("generate_taunts handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("generate_taunts", { category: "shakespeare" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(categoriesPayload)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
