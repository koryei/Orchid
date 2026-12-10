import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import type { FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("is non-empty, unique and fully populated", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
      expect(entry.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "DELETE"]).toContain(entry.method);
    }
  });

  test("contains representative operations of every resource group", () => {
    const byOperation = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byOperation.get("searchRecipes")?.path).toBe("/recipes/complexSearch");
    expect(byOperation.get("clearMealPlanDay")?.method).toBe("DELETE");
    expect(byOperation.get("getRecipeInformation")?.path).toBe("/recipes/{id}/information");
    expect(byOperation.get("computeIngredientAmount")?.path).toBe("/food/ingredients/{id}/amount");
  });
});

describe("OrchidClient", () => {
  test("call() resolves an operation id, substitutes path params and sends the api key", async () => {
    const payload = { id: 716429, title: "Pasta" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.call("getRecipeInformation", { path: { id: 716429 } });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/recipes/716429/information");
    expect(url.searchParams.get("apiKey")).toBe("secret-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes booleans", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.call("searchRecipes", {
      query: { query: "pasta", addRecipeInformation: true, number: 5, offset: 0 },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/recipes/complexSearch");
    expect(url.searchParams.get("query")).toBe("pasta");
    expect(url.searchParams.get("addRecipeInformation")).toBe("true");
    expect(url.searchParams.get("number")).toBe("5");
    expect(url.searchParams.has("apiKey")).toBe(false);
  });

  test("POST operations send a JSON body with the right content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ totalGlycemicLoad: 10 }));
    const client = new OrchidClient({ fetch });
    const body = { ingredients: ["1 kiwi"] };
    await client.call("computeGlycemicLoad", { body });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("form-encoded string bodies keep the urlencoded content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ cuisine: "Italian" }));
    const client = new OrchidClient({ fetch });
    await client.call("classifyCuisine", { body: "title=Pork+roast" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("title=Pork+roast");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
  });

  test("missing path parameter is rejected before any request is issued", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("getMenuItemInformation", {})).rejects.toThrow("Missing path parameter: id");
    expect(calls).toHaveLength(0);
  });

  test("unknown operation ids are rejected", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("doesNotExist" as never)).rejects.toThrow("Unknown operation: doesNotExist");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ text: "joke" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("getARandomFoodJoke")).resolves.toEqual({ text: "joke" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("getRandomFoodTrivia").catch((err: unknown) => err);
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
    await expect(client.call("getWineDescription", { query: { wine: "merlot" } })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful JSON response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("getRandomFoodTrivia")).rejects.toThrow("Malformed JSON response");
  });

  test("returns raw text for HTML responses", async () => {
    const { fetch } = mockFetch(
      () => new Response("<div>label</div>", { status: 200, headers: { "Content-Type": "text/html" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.call("visualizeProductNutritionByID", { path: { id: 7657 } })).resolves.toBe(
      "<div>label</div>"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("getARandomFoodJoke", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/recipes/random")).toThrow("Unsupported protocol");
    const traversal = new OrchidClient({ baseUrl: "https://api.spoonacular.com" });
    expect(() => traversal.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: 1" } });
    await expect(client.call("getARandomFoodJoke")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per SDK endpoint with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { id: 1 }, query: { q: "x" } }).success).toBe(true);
    }
  });

  test("tool names are snake_case versions of operation ids", () => {
    const byName = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));
    expect(byName.get("search_recipes")?.operationId).toBe("searchRecipes");
    expect(byName.get("get_recipe_information")?.operationId).toBe("getRecipeInformation");
    expect(byName.get("clear_meal_plan_day")?.operationId).toBe("clearMealPlanDay");
    expect(byName.get("get_a_random_food_joke")?.operationId).toBe("getARandomFoodJoke");
  });

  test("a tool handler executes the underlying SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ wineDescription: "dry red" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getWineDescription");
    if (!tool) {
      throw new Error("getWineDescription tool missing");
    }
    const result = await tool.handler({ query: { wine: "merlot" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"wineDescription\":\"dry red\"}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("wine")).toBe("merlot");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_a_random_food_joke", { extra: true });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_a_random_food_joke", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe("apisguru-apis-spoonacular.com-1.1-openapi");
  });
});
