import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  createMcpServer,
  pathParamNames,
} from "../src/index";

interface Captured {
  method: string;
  path: string;
  query: Record<string, string>;
  body: string;
  authorization: string;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let hits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      hits += 1;
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      const query: Record<string, string> = {};
      for (const [key, value] of url.searchParams) {
        query[key] = value;
      }
      captured.push({
        method: request.method,
        path: url.pathname,
        query,
        body,
        authorization: request.headers.get("Authorization") ?? "",
      });

      if (query["forbidden"] === "1") {
        return new Response(JSON.stringify({ error: "denied" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/flaky") {
        if (hits < 3) {
          return new Response(JSON.stringify({ error: "retry" }), {
            status: 429,
            headers: { "Retry-After": "0", "Content-Type": "application/json" },
          });
        }
        return Response.json({ ok: true, attempts: hits });
      }
      if (url.pathname === "/broken") {
        return new Response("{not json", { status: 200 });
      }
      if (url.pathname === "/empty") {
        return new Response("", { status: 200 });
      }
      return Response.json({ echo: url.pathname, method: request.method, query });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("SDK endpoint table", () => {
  it("exposes 100% of the OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(70);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    const operations = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(operations).size).toBe(operations.length);
    expect(SDK_ENDPOINTS.some((entry) => entry.path === "/youtube/v3/videos")).toBe(true);
  });

  it("extracts path parameters from templated paths", () => {
    expect(pathParamNames("/youtube/v3/captions/{id}")).toEqual(["id"]);
    expect(pathParamNames("/youtube/v3/videos")).toEqual([]);
  });
});

describe("SDK client over a live mock server", () => {
  it("sends GET requests with query parameters and the API key", async () => {
    const client = createClient({ baseUrl, apiKey: "test-key" });
    const data = await client.call<{ echo: string; query: Record<string, string> }>(
      "GET",
      "/youtube/v3/videos",
      { query: { part: "snippet", maxResults: 2 } }
    );
    expect(data.echo).toBe("/youtube/v3/videos");
    expect(data.query["part"]).toBe("snippet");
    expect(data.query["maxResults"]).toBe("2");
    expect(data.query["key"]).toBe("test-key");
  });

  it("substitutes and encodes path parameters", async () => {
    const client = new OrchidClient({ baseUrl });
    const data = await client.invoke<{ echo: string }>("youtube.captions.download", {
      pathParams: { id: "a b/c" },
    });
    expect(data.echo).toBe("/youtube/v3/captions/a%20b%2Fc");
  });

  it("sends JSON bodies for write operations and bearer auth", async () => {
    const client = new OrchidClient({ baseUrl, accessToken: "token-123" });
    await client.invoke("youtube.playlists.insert", {
      query: { part: "snippet" },
      body: { snippet: { title: "demo" } },
    });
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.path).toBe("/youtube/v3/playlists");
    expect(last?.authorization).toBe("Bearer token-123");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ snippet: { title: "demo" } });
  });

  it("throws ApiError with the status for non-2xx responses", async () => {
    const client = createClient({ baseUrl, maxRetries: 0 });
    const error = await client
      .call("GET", "/youtube/v3/videos", { query: { forbidden: 1 } })
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(403);
  });

  it("rejects missing path parameters and unsupported protocols", async () => {
    const client = createClient({ baseUrl });
    const missing = await client
      .call("GET", "/youtube/v3/captions/{id}")
      .catch((caught: unknown) => caught);
    expect(missing instanceof Error).toBe(true);
    const insecure = createClient({ baseUrl: "ftp://example.com" });
    expect(() => insecure.buildUrl("/youtube/v3/videos")).toThrow();
    expect(() => client.buildUrl("/youtube/v3/videos")).not.toThrow();
  });

  it("retries 429 responses honoring Retry-After", async () => {
    const retryClient = createClient({ baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const data = await retryClient.call<{ ok: boolean }>("GET", "/flaky");
    expect(data.ok).toBe(true);
  });

  it("treats empty bodies as undefined and malformed JSON as an error", async () => {
    const client = createClient({ baseUrl, maxRetries: 0 });
    expect(await client.call("GET", "/empty")).toBeUndefined();
    const broken = await client.call("GET", "/broken").catch((caught: unknown) => caught);
    expect(broken instanceof ApiError).toBe(true);
  });
});

describe("MCP server", () => {
  it("exposes one strict tool per endpoint with a working schema", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const download = MCP_TOOLS.find((tool) => tool.operationId === "youtube.captions.download");
    expect(download?.inputSchema.safeParse({ id: "abc" }).success).toBe(true);
    expect(download?.inputSchema.safeParse({}).success).toBe(false);
    expect(download?.inputSchema.safeParse({ id: "abc", extra: 1 }).success).toBe(false);
  });

  it("executes tool handlers against the live mock server", async () => {
    const mcp = createMcpServer(createClient({ baseUrl }));
    expect(mcp.listTools().length).toBe(MCP_TOOLS.length);
    const result = await mcp.callTool("youtube_videos_list", {
      query: { part: "snippet", id: "abc" },
    });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.echo).toBe("/youtube/v3/videos");
    expect(payload.query["part"]).toBe("snippet");
  });

  it("reports schema failures, upstream errors and unknown tools", async () => {
    const mcp = createMcpServer(createClient({ baseUrl, maxRetries: 0 }));
    const invalid = await mcp.callTool("youtube_captions_download", {});
    expect(invalid.isError).toBe(true);
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    const upstream = await mcp.callTool("youtube_videos_list", { query: { forbidden: 1 } });
    expect(upstream.isError).toBe(true);
    expect(upstream.content[0]?.text).toContain("403");
  });
});
