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

const SPEC_KEYS = [
  "DELETE /fact",
  "GET /fact",
  "PUT /fact",
  "GET /fact/categories",
  "GET /fact/fod",
  "GET /fact/fod/categories",
  "GET /fact/numbers",
  "GET /fact/onthisday/born",
  "GET /fact/onthisday/died",
  "GET /fact/onthisday/event",
  "GET /fact/random",
  "GET /fact/search",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_KEYS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getRandomFact forwards category and subcategory", async () => {
    const payload = {
      success: { total: 1 },
      contents: { fact: "Honey never spoils.", id: "abc", category: "food", subcategory: "honey" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getRandomFact({ category: "food", subcategory: "honey" });
    expect(result.contents?.fact).toBe("Honey never spoils.");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.fungenerators.com");
    expect(url.pathname).toBe("/fact/random");
    expect(url.searchParams.get("category")).toBe("food");
    expect(url.searchParams.get("subcategory")).toBe("honey");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("searchFacts omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: { total: 0 }, contents: {} }));
    const client = createClient({ fetch });
    await client.searchFacts({ query: "", category: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
    expect(url.pathname).toBe("/fact/search");
  });

  test("addFact issues a PUT with every required query parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1 }, contents: { id: "new-id" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.addFact({
      fact: "Octopuses have three hearts.",
      category: "animals",
      subcategory: "octopus",
      tags: "sea,hearts",
    });
    expect(result.contents?.id).toBe("new-id");
    expect(calls[0]?.method).toBe("PUT");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("fact")).toBe("Octopuses have three hearts.");
    expect(url.searchParams.get("category")).toBe("animals");
    expect(url.searchParams.get("subcategory")).toBe("octopus");
    expect(url.searchParams.get("tags")).toBe("sea,hearts");
  });

  test("deleteFact uses the DELETE method and the id parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1 }, contents: { mesg: "Fact 62D6iKM9 is deleted" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.deleteFact("62D6iKM9");
    expect(result.contents?.mesg).toBe("Fact 62D6iKM9 is deleted");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("id")).toBe("62D6iKM9");
  });

  test("getNumberFact sends the number as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1 }, contents: { number: 11, fact: "11 is prime." } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getNumberFact({ number: 11 });
    expect(result.contents?.number).toBe(11);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("number")).toBe("11");
  });

  test("sends the X-Fungenerators-Api-Secret header when an apiKey is configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: { total: 1 } }));
    const client = new OrchidClient({ fetch, apiKey: "secret-value" });
    await client.getFact({ id: "abc" });
    expect(calls[0]?.headers.get("X-Fungenerators-Api-Secret")).toBe("secret-value");
  });

  test("honours a custom baseUrl for on-this-day endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: { total: 1 }, contents: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getBornOnThisDay({ month: "8", day: "26" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/fact/onthisday/born");
    expect(url.searchParams.get("month")).toBe("8");
    expect(url.searchParams.get("day")).toBe("26");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ contents: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFactOfTheDay()).resolves.toEqual({ contents: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listFactOfTheDayCategories().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 401, message: "Unauthorized" } }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getFact({ id: "abc" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCategories()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getEventOnThisDay({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/fact/random")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ contents: {} }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getRandomFact()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_random_fact handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ contents: { fact: "Bananas are berries." } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_random_fact");
    if (!tool) {
      throw new Error("get_random_fact tool missing");
    }
    const result = await tool.handler({ category: "plants" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(
      JSON.stringify({ contents: { fact: "Bananas are berries." } })
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("category")).toBe("plants");
  });

  test("search_facts validates input and forwards the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: { total: 1 }, contents: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_facts", { query: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("search_facts", { query: "amazon", category: "rivers" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("query")).toBe("amazon");
    expect(url.searchParams.get("category")).toBe("rivers");
  });

  test("add_fact rejects unknown keys and requires every parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1 }, contents: { id: "x" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("add_fact", { content: "a", category: "b" });
    expect(missing.isError).toBe(true);
    const extra = await server.callTool("add_fact", {
      content: "a",
      category: "b",
      subcategory: "c",
      tags: "d",
      extra: true,
    });
    expect(extra.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("add_fact", {
      content: "a",
      category: "b",
      subcategory: "c",
      tags: "d",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("on-this-day tools enforce month and day ranges", async () => {
    const { fetch } = mockFetch(() => json({ success: { total: 1 }, contents: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const badMonth = await server.callTool("get_born_on_this_day", { month: "13" });
    expect(badMonth.isError).toBe(true);
    const badDay = await server.callTool("get_died_on_this_day", { day: "0" });
    expect(badDay.isError).toBe(true);
    const ok = await server.callTool("get_event_on_this_day", { month: "8", day: "26" });
    expect(ok.isError).toBeUndefined();
  });

  test("get_fact handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_fact", { id: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_KEYS.length);
  });
});
