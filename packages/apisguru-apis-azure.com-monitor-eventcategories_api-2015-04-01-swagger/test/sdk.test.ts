import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  EventCategoriesClient,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const CATEGORIES = {
  value: [
    { localizedValue: "category1", value: "category1" },
    { localizedValue: "category2", value: "category2" },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/microsoft.insights/eventcategories",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("EventCategoriesClient", () => {
  test("listEventCategories targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(CATEGORIES));
    const client = new EventCategoriesClient({ fetch, token: "secret-token" });
    const result = await client.listEventCategories();
    expect(result).toEqual(CATEGORIES);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/microsoft.insights/eventcategories");
    expect(url.searchParams.get("api-version")).toBe("2015-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listEventCategories honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listEventCategories({ apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CATEGORIES)
    );
    const client = new EventCategoriesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listEventCategories()).resolves.toEqual(CATEGORIES);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new EventCategoriesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listEventCategories().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON and cross-origin base URLs", async () => {
    const malformed = new EventCategoriesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listEventCategories()).rejects.toThrow("Malformed JSON response");

    expect(() => new EventCategoriesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    const client = new EventCategoriesClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/providers/microsoft.insights/eventcategories", {
      "api-version": "2015-04-01",
    });
    expect(url.toString()).toBe(
      "https://management.azure.com/providers/microsoft.insights/eventcategories?api-version=2015-04-01"
    );
  });

  test("rejects a payload that is not an event category collection", async () => {
    const client = new EventCategoriesClient({ fetch: mockFetch(() => json({ nope: true })).fetch });
    const error = await client.listEventCategories().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("event_categories_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CATEGORIES));
    const tools = createMcpTools(new EventCategoriesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "event_categories_list");
    if (!tool) {
      throw new Error("event_categories_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CATEGORIES));
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new EventCategoriesClient({ fetch }));
    const invalid = await server.callTool("event_categories_list", { apiVersion: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("event_categories_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and listTools reports the catalogue", async () => {
    const server = createMcpServer(new EventCategoriesClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("event_categories_list");
  });
});
