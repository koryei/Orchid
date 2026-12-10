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

const nutritionPayload = {
  items: [{ name: "rice", serving_size_g: 158, calories: 205, total_fat_g: 0.4 }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /v1/nutrition"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getNutrition hits /v1/nutrition with the query string", async () => {
    const { fetch, calls } = mockFetch(() => json(nutritionPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.getNutrition({ query: "1 cup of rice" });
    expect(result).toEqual(nutritionPayload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.calorieninjas.com");
    expect(url.pathname).toBe("/v1/nutrition");
    expect(url.searchParams.get("query")).toBe("1 cup of rice");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards the API key header from client options", async () => {
    const { fetch, calls } = mockFetch(() => json(nutritionPayload));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.getNutrition({ query: "apple" });
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("client-key");
  });

  test("per-call apiKey overrides the client key and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/", apiKey: "client-key" });
    await client.getNutrition({ query: "banana", apiKey: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/nutrition");
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("call-key");
  });

  test("rejects queries longer than the OpenAPI maxLength", async () => {
    const { fetch, calls } = mockFetch(() => json(nutritionPayload));
    const client = new OrchidClient({ fetch });
    await expect(client.getNutrition({ query: "a".repeat(1501) })).rejects.toThrow(
      "query exceeds 1500 characters"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(nutritionPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getNutrition({ query: "rice" })).resolves.toEqual(nutritionPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getNutrition({ query: "rice" }).catch((err: unknown) => err);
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
    await expect(client.getNutrition({ query: "rice" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getNutrition({ query: "rice" })).rejects.toThrow("Malformed JSON response");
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
      client.getNutrition({ query: "rice" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs and CRLF header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/nutrition")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ headers: { "X-Test": "a\r\nB: c" } });
    expect(injected.getNutrition({ query: "rice" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /v1/nutrition"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ query: "rice", unexpected: true }).success).toBe(false);
    }
  });

  test("get_nutrition handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(nutritionPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_nutrition");
    if (!tool) {
      throw new Error("get_nutrition tool missing");
    }
    const result = await tool.handler({ query: "rice" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(nutritionPayload));
  });

  test("get_nutrition validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_nutrition", { query: 5 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_nutrition", { query: "rice" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ items: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
