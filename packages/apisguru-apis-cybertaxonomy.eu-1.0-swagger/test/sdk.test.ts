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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /capabilities",
      "GET /search",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("capabilities decodes a provider list and hits /capabilities", async () => {
    const providers = [
      { id: "pesi", label: "PESI", searchModes: ["scientificNameExact"], version: "1.0" },
      { id: "eunis", label: "EUNIS" },
    ];
    const { fetch, calls } = mockFetch(() => json(providers));
    const client = new OrchidClient({ fetch });
    const result = await client.capabilities();
    expect(result).toEqual(providers);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://cybertaxonomy.eu/eu-bon/utis/1.0/capabilities");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("search forwards every query parameter", async () => {
    const payload = { query: [{ request: { queryString: "Bellis perennis" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.search({
      query: "Bellis perennis",
      providers: "pesi,eunis",
      searchMode: "scientificNameLike",
      addSynonymy: true,
      timeout: 1500,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/eu-bon/utis/1.0/search");
    expect(url.searchParams.get("query")).toBe("Bellis perennis");
    expect(url.searchParams.get("providers")).toBe("pesi,eunis");
    expect(url.searchParams.get("searchMode")).toBe("scientificNameLike");
    expect(url.searchParams.get("addSynonymy")).toBe("true");
    expect(url.searchParams.get("timeout")).toBe("1500");
  });

  test("search omits unset optional params and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ query: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.search({ query: "Prionus" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/search");
    expect(url.searchParams.get("query")).toBe("Prionus");
    expect(url.searchParams.has("providers")).toBe(false);
    expect(url.searchParams.has("timeout")).toBe(false);
  });

  test("search rejects an empty query without performing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.search({ query: "" })).rejects.toThrow("non-empty query");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.capabilities()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.capabilities().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.search({ query: "Bellis" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.capabilities()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.capabilities({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/capabilities")).toThrow("Unsupported protocol");
    const sameOrigin = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(sameOrigin.buildUrl("/search").toString()).toBe("https://example.test/api/search");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /capabilities", "GET /search"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("capabilities handler executes the SDK call", async () => {
    const providers = [{ id: "pesi", label: "PESI" }];
    const { fetch } = mockFetch(() => json(providers));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "capabilities");
    if (!tool) {
      throw new Error("capabilities tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(providers));
  });

  test("search handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search", { query: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("search", { query: "Bellis perennis" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("search handler returns the decoded envelope on success", async () => {
    const payload = { query: [{ response: [{ matchingNameString: "Bellis perennis" }] }] };
    const { fetch } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("search", { query: "Bellis perennis", addSynonymy: false });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
