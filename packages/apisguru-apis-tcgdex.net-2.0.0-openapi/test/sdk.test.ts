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

const CARD = {
  id: "base1-1",
  localId: "1",
  name: "Alakazam",
  category: "Pokemon",
  rarity: "Rare",
  set: { id: "base1", name: "Base Set", cardCount: { official: 100, total: 101 } },
  legal: { expanded: false, standard: false },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(33);
    expect(new Set(keys).size).toBe(33);
    expect(keys).toContain("GET /cards");
    expect(keys).toContain("GET /sets/{set}/{cardLocalId}");
    expect(keys).toContain("GET /regulation-marks/{regulation-mark}");
    expect(keys.every((key) => key.startsWith("GET "))).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCards targets /v2/en/cards and decodes a JSON array", async () => {
    const payload = [{ id: "base1-1", localId: "1", name: "Alakazam" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listCards()).resolves.toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.tcgdex.net/v2/en/cards");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCard encodes the cardId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(CARD));
    const client = createClient({ fetch });
    const card = await client.getCard("base1-1");
    expect(card.name).toBe("Alakazam");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/en/cards/base1-1");
  });

  test("getSetCard fills both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CARD));
    const client = new OrchidClient({ fetch, lang: "fr" });
    await client.getSetCard("base1", "1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/fr/sets/base1/1");
  });

  test("path parameters are URL-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getIllustrator("Ken Sugimori");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/en/illustrators/Ken%20Sugimori");
  });

  test("forwards query parameters and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listCards({ page: 2, order: "name" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/cards");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("order")).toBe("name");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["Fire"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listEnergyTypes()).resolves.toEqual(["Fire"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCard("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listTypes()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listStages({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/cards")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Trace": "ok\r\nInjected: 1" },
    });
    await expect(injected.listCards()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(33);
    expect(new Set(keys).size).toBe(33);
    for (const entry of SDK_ENDPOINTS) {
      expect(keys).toContain(`${entry.method} ${entry.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_sets handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: "base1", name: "Base Set" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_sets");
    if (!tool) {
      throw new Error("list_sets tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"base1\",\"name\":\"Base Set\"}]");
  });

  test("get_card handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_card", { cardId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_card", { cardId: "base1-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(33);
  });
});
