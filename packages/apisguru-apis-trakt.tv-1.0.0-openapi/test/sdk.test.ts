import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, TraktClient, createClient } from "../src/client";
import { ENDPOINT_ROWS } from "../src/endpoints";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK", () => {
  test("SDK_ENDPOINTS covers the whole endpoint table with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINT_ROWS.length);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(150);
  });

  test("buildUrl fills path parameters and query strings", () => {
    const client = new TraktClient();
    const url = client.buildUrl("/movies/{id}", { id: "tron-legacy-2010" }, { extended: "full" });
    expect(url.toString()).toBe("https://api.trakt.tv/movies/tron-legacy-2010?extended=full");
  });

  test("findEndpoint matches a concrete path against the table", () => {
    const client = new TraktClient();
    expect(client.findEndpoint("GET", "/movies/tron-legacy-2010")?.path).toBe("/movies/{id}");
    expect(client.findEndpoint("POST", "/movies/tron-legacy-2010")).toBeUndefined();
  });

  test("rejects path traversal, missing parameters and unsupported protocols", () => {
    const client = new TraktClient();
    expect(() => client.buildUrl("/movies/{id}", { id: "../secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/movies/{id}", {})).toThrow("Missing required path parameter");
    expect(() => new TraktClient({ baseUrl: "ftp://example.test" }).buildUrl("/movies")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new TraktClient({
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
      fetch: async () => json({}),
    });
    await expect(client.request("GET", "/movies/trending")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries retryable statuses then surfaces ApiError", async () => {
    let calls = 0;
    const client = createClient({
      baseDelayMs: 1,
      maxRetries: 1,
      fetch: async () => {
        calls += 1;
        return json({ message: "down" }, 503);
      },
    });
    const error = await client.request("GET", "/movies/trending").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toBe(2);
  });

  test("does not retry 4xx client errors", async () => {
    let calls = 0;
    const client = createClient({
      maxRetries: 3,
      fetch: async () => {
        calls += 1;
        return json({ message: "missing" }, 404);
      },
    });
    await expect(client.request("GET", "/movies/nope")).rejects.toThrow("HTTP 404");
    expect(calls).toBe(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const client = createClient({
      maxRetries: 0,
      fetch: async () => new Response("{not-json", { status: 200 }),
    });
    await expect(client.request("GET", "/movies/trending")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("sends JSON bodies and default Trakt headers", async () => {
    const seen: { init?: RequestInit; url: string }[] = [];
    const client = new TraktClient({
      headers: { "trakt-api-key": "client-id" },
      fetch: async (input, init) => {
        seen.push({ url: String(input), init });
        return json({ id: 1 }, 201);
      },
    });
    await client.request("POST", "/scrobble/start", { body: { progress: 1.25 } });
    const call = seen[0];
    expect(call?.url).toBe("https://api.trakt.tv/scrobble/start");
    const headers = new Headers(call?.init?.headers);
    expect(headers.get("trakt-api-key")).toBe("client-id");
    expect(headers.get("trakt-api-version")).toBe("2");
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(call?.init?.body).toBe("{\"progress\":1.25}");
  });

  test("requestByOperationId resolves through the table", async () => {
    const client = createClient({ fetch: async () => json({ title: "Dune" }) });
    const result = await client.requestByOperationId("Get a movie", { path: { id: "dune-2021" } });
    expect(result).toEqual({ title: "Dune" });
    await expect(client.requestByOperationId("does not exist")).rejects.toThrow(
      "Unknown operationId"
    );
  });
});

describe("MCP server", () => {
  test("MCP tools cover every SDK endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameters become required schema fields", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/shows/{id}/seasons/{season}");
    if (!tool) {
      throw new Error("season tool missing");
    }
    expect(tool.inputSchema.safeParse({ id: "game-of-thrones" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: "game-of-thrones", season: 1 }).success).toBe(true);
  });

  test("MCP handler executes the SDK request", async () => {
    const tools = createMcpTools(new TraktClient({ fetch: async () => json({ title: "Dune" }) }));
    const tool = tools.find((entry) => entry.path === "/movies/{id}" && entry.method === "GET");
    if (!tool) {
      throw new Error("movie tool missing");
    }
    const result = await tool.handler({ id: "dune-2021", query: { extended: "full" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"title\":\"Dune\"}");
  });

  test("MCP server reports unknown tools, invalid input and HTTP failures", async () => {
    const server = createMcpServer(
      new TraktClient({ maxRetries: 0, fetch: async () => json({ message: "nope" }, 401) })
    );
    expect((await server.callTool("nope", {})).isError).toBe(true);
    expect((await server.callTool(MCP_TOOLS[0]?.name ?? "", { bad: 1 })).isError).toBe(true);
    const failure = await server.callTool("get_movies_by_id", { id: "dune-2021" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-trakt.tv-1.0.0-openapi");
  });
});
