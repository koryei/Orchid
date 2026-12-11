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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const FREE_FORM_SEARCH_TOOLS = new Set(["recipe_search", "recipe_search_random"]);

describe("SDK endpoint manifest", () => {
  test("lists every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(66);
    expect(new Set(keys).size).toBe(66);
    expect(keys).toContain("GET /recipe/{id}");
    expect(keys).toContain("DELETE /grocerylist/item/{guid}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("fills path parameters and sends the API key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ RecipeID: 42, Title: "Soup" }));
    const client = new OrchidClient({ fetch, apiKey: "key-123" });
    const recipe = await client.request("GET", "/recipe/{id}", { id: 42 }, { prefetch: true });
    expect(recipe).toEqual({ RecipeID: 42, Title: "Soup" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/recipe/42");
    expect(url.searchParams.get("prefetch")).toBe("true");
    expect(calls[0]?.headers.get("X-BigOven-API-Key")).toBe("key-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards every query filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResultCount: 0, Results: [] }));
    const client = createClient({ fetch });
    await client.request("GET", "/recipes", {}, { title_kw: "pie", pg: 2, rpp: 25, photos: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/recipes");
    expect(url.searchParams.get("title_kw")).toBe("pie");
    expect(url.searchParams.get("pg")).toBe("2");
    expect(url.searchParams.get("rpp")).toBe("25");
    expect(url.searchParams.get("photos")).toBe("true");
  });

  test("sends a PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ StatusCode: 0 }));
    const client = new OrchidClient({ fetch });
    await client.request("PUT", "/grocerylist/item/{guid}", { guid: "guid-1" }, {}, { name: "Milk", ischecked: false });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/grocerylist/item/guid-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Milk", ischecked: false });
  });

  test("builds nested path parameters in order", async () => {
    const { fetch, calls } = mockFetch(() => json({ ID: 7 }));
    const client = new OrchidClient({ fetch });
    await client.request("GET", "/recipe/{recipeId}/note/{noteId}", { recipeId: 100, noteId: 7 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/recipe/100/note/7");
    await client.request("DELETE", "/recipe/{recipeId}/review/{reviewId}", { recipeId: 55, reviewId: 3 });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/recipe/55/review/3");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("rejects missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.request("GET", "/recipe/{id}")).rejects.toThrow("Missing path parameter: id");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Title: "Ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("GET", "/recipes/random")).resolves.toEqual({ Title: "Ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GET", "/me").catch((err: unknown) => err);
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
    await expect(client.request("GET", "/collections")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.request("GET", "/recipe/categories")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/me")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.request("GET", "/me/skinny")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("sends Basic authentication when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, basicAuth: "user:pass" });
    await client.request("GET", "/me");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
      if (!FREE_FORM_SEARCH_TOOLS.has(tool.name)) {
        expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      }
    }
  });

  test("recipe_get handler executes the SDK call with path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ RecipeID: 9 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "recipe_get");
    if (!tool) {
      throw new Error("recipe_get tool missing");
    }
    const result = await tool.handler({ id: 9 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"RecipeID":9}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/recipe/9");
  });

  test("recipe_search handler forwards query filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResultCount: 1 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("recipe_search", { any_kw: "tacos", pg: 1, rpp: 10 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("any_kw")).toBe("tacos");
    expect(url.searchParams.get("rpp")).toBe("10");
  });

  test("grocerylist_update_item sends the body and path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ StatusCode: 0 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("grocerylist_update_item", { guid: "abc", body: { name: "Eggs" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/grocerylist/item/abc");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Eggs" });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("recipe_get", { id: "not-a-number" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("recipe_get", { id: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every endpoint", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(66);
  });
});
