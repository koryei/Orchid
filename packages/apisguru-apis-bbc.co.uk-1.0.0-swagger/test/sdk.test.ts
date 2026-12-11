import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, createMcpServer } from "../src/index";

interface Call {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly apiKey: string | null;
  readonly body: string;
}

const calls: Call[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let boomHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "DELETE" ? "" : await req.text();
      calls.push({
        method: req.method,
        path: url.pathname,
        query: url.search,
        apiKey: req.headers.get("X-API-Key"),
        body,
      });
      if (url.pathname === "/radio/boom") {
        boomHits += 1;
        if (boomHits === 1) {
          return new Response("{}", { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ path: url.pathname, retried: boomHits > 1 });
      }
      if (url.pathname === "/radio/broken") {
        return new Response("{}", { status: 400 });
      }
      return Response.json({ path: url.pathname, query: url.search, method: req.method });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const clientFor = (): OrchidClient =>
  new OrchidClient({ baseUrl, apiKey: "test-key", maxRetries: 1, baseDelayMs: 1 });

describe("SDK", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(75);
    const keys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    expect(keys.has("GET /radio/networks.json")).toBe(true);
    expect(keys.has("DELETE /my/music/favourites/{type}/{id}")).toBe(true);
    expect(keys.has("POST /my/plays")).toBe(true);
    expect(keys.size).toBe(75);
  });

  test("GET operation sends method, path params, query and API key", async () => {
    calls.length = 0;
    const data = await clientFor().call<{ path: string }>("getPodcastByPid", {
      path: { pid: "p00abc" },
      query: { limit: 5, offset: 0 },
    });
    expect(data.path).toBe("/podcasts/p00abc");
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.query).toContain("limit=5");
    expect(call?.query).toContain("offset=0");
    expect(call?.apiKey).toBe("test-key");
  });

  test("POST operation serialises the JSON body", async () => {
    calls.length = 0;
    await clientFor().call("postMyPlays", {
      body: { action: "started", elapsed_time: 0, pid: "p1", resource_type: "clip", version_pid: "v1" },
    });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.path).toBe("/my/plays");
    expect(JSON.parse(call?.body ?? "{}")).toMatchObject({ action: "started", pid: "p1" });
  });

  test("429 responses are retried and then succeed", async () => {
    const data = await clientFor().request<{ retried: boolean }>("GET", "/radio/boom");
    expect(data.retried).toBe(true);
    expect(boomHits).toBe(2);
  });

  test("non-2xx responses throw ApiError with the status", async () => {
    const error = await clientFor()
      .request("GET", "/radio/broken")
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
  });

  test("unknown operation ids are rejected", async () => {
    await expect(clientFor().call("nope_nope")).rejects.toThrow("Unknown operation");
  });

  test("CRLF header values are rejected before sending", async () => {
    const client = new OrchidClient({ baseUrl, headers: { "X-Trace": "a\r\nb" } });
    await expect(client.request("GET", "/podcasts")).rejects.toThrow("CRLF");
  });
});

describe("MCP", () => {
  test("MCP_TOOLS exposes every endpoint with a Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(75);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("generated schema requires path parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getContainer");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "c1" }).success).toBe(true);
  });

  test("tool handler performs the HTTP call", async () => {
    calls.length = 0;
    const mcp = createMcpServer(clientFor());
    const result = await mcp.callTool("get_podcasts_featured", { query: { limit: 2 } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.path).toBe("/podcasts/featured");
    expect(calls[0]?.query).toContain("limit=2");
  });

  test("tool handler returns the response payload as text", async () => {
    const mcp = createMcpServer(clientFor());
    const result = await mcp.callTool("get_radio_networks", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("/radio/networks.json");
  });

  test("invalid tool input is reported without a request", async () => {
    calls.length = 0;
    const result = await createMcpServer(clientFor()).callTool("get_container", {});
    expect(result.isError).toBe(true);
    expect(calls.length).toBe(0);
  });

  test("unknown tool names are reported", async () => {
    const result = await createMcpServer(clientFor()).callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
