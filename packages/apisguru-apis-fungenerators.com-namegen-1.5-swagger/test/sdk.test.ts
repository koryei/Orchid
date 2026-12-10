import { describe, expect, test } from "bun:test";
import { ApiError, NamegenClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
  success: { total: "37", start: 0, limit: 5 },
  contents: [
    [
      { name: "elf", title: "Elf Name Generator", suggestion_supported: "0", unisex: false },
      { name: "ninja", title: "Ninja Name generator", suggestion_supported: "0", unisex: true },
    ],
  ],
};

const generatePayload = {
  success: { total: null, start: 0, limit: 5 },
  contents: { category: "ninja", names: ["Snow Strikes", "Rapid Fall"] },
  copyright: "https://fungenerators.com/",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /name/categories",
      "GET /name/generate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("NamegenClient", () => {
  test("getCategories returns the parsed category envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(categoriesPayload));
    const client = new NamegenClient({ fetch });
    const result = await client.getCategories();
    expect(result.contents?.[0]?.[0]?.name).toBe("elf");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/name/categories");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCategories forwards start and limit query params", async () => {
    const { fetch, calls } = mockFetch(() => json(categoriesPayload));
    const client = createClient({ fetch });
    await client.getCategories({ start: 0, limit: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/name/categories");
    expect(url.searchParams.get("start")).toBe("0");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("generateName forwards category, suggest, pagination and variation", async () => {
    const { fetch, calls } = mockFetch(() => json(generatePayload));
    const client = new NamegenClient({ fetch });
    const result = await client.generateName({
      category: "ninja",
      suggest: "storm",
      start: 0,
      limit: 5,
      variation: "any",
    });
    expect(result.contents?.names).toEqual(["Snow Strikes", "Rapid Fall"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/name/generate");
    expect(url.searchParams.get("category")).toBe("ninja");
    expect(url.searchParams.get("suggest")).toBe("storm");
    expect(url.searchParams.get("start")).toBe("0");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("variation")).toBe("any");
  });

  test("sends the API secret header and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(generatePayload));
    const client = new NamegenClient({ fetch, apiKey: "secret-value", baseUrl: "https://example.test/api/" });
    await client.generateName({ category: "elf" });
    expect(calls[0]?.headers.get("X-Fungenerators-Api-Secret")).toBe("secret-value");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/name/generate");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(generatePayload));
    const client = new NamegenClient({ fetch });
    await client.generateName({ category: "elf", suggest: "", variation: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["category"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json(categoriesPayload)
    );
    const client = new NamegenClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCategories()).resolves.toEqual(categoriesPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new NamegenClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCategories().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 unauthorised responses", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 401, message: "Unauthorized" } }, 401)
    );
    const client = new NamegenClient({ fetch, maxRetries: 3 });
    await expect(client.getCategories()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NamegenClient({ fetch, maxRetries: 0 });
    await expect(client.getCategories()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NamegenClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCategories({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new NamegenClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/name/categories")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(categoriesPayload));
    const client = new NamegenClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getCategories()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /name/categories", "GET /name/generate"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_name_categories handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(categoriesPayload));
    const tools = createMcpTools(new NamegenClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_name_categories");
    if (!tool) {
      throw new Error("list_name_categories tool missing");
    }
    const result = await tool.handler({ limit: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(categoriesPayload);
  });

  test("generate_names handler validates input and forwards parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(generatePayload));
    const server = createMcpServer(new NamegenClient({ fetch }));
    const invalid = await server.callTool("generate_names", { category: 5 });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("generate_names", {});
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("generate_names", { category: "ninja", variation: "female" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("category")).toBe("ninja");
    expect(url.searchParams.get("variation")).toBe("female");
  });

  test("generate_names handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new NamegenClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("generate_names", { category: "elf" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new NamegenClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
