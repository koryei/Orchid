import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  fillPath,
  pathParams,
  toolName,
} from "../src/index";

interface Captured {
  method: string;
  path: string;
  query: Record<string, string>;
  body: string;
}

let server: ReturnType<typeof Bun.serve> | undefined;
let baseUrl = "";
let captured: Captured[] = [];
let flakyHits = 0;
let client: OrchidClient;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req: Request): Promise<Response> {
      const url = new URL(req.url);
      const body = await req.text();
      captured.push({
        method: req.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        body,
      });
      if (url.pathname === "/games/v1/flaky") {
        flakyHits += 1;
        if (flakyHits === 1) {
          return new Response("busy", { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ retried: true });
      }
      if (url.pathname === "/games/v1/broken") {
        return new Response("boom", { status: 500 });
      }
      if (url.pathname === "/games/v1/empty") {
        return new Response(null, { status: 204 });
      }
      return Response.json({ path: url.pathname, method: req.method });
    },
  });
  baseUrl = server.url.origin;
  client = new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1, accessToken: "test-token" });
});

afterAll(() => {
  server?.stop(true);
});

function toolById(operationId: string) {
  const tool = MCP_TOOLS.find((entry) => entry.operationId === operationId);
  if (!tool) {
    throw new Error(`missing tool for ${operationId}`);
  }
  return tool;
}

describe("endpoint table", () => {
  test("covers every spec operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(35);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(35);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(35);
    expect(keys.has("GET /games/v1/leaderboards/{leaderboardId}/window/{collection}")).toBe(true);
    expect(keys.has("POST /games/v1/recall:linkPersona")).toBe(true);
  });

  test("derives path placeholders and validates them", () => {
    expect(pathParams("/games/v1/players/{playerId}/snapshots")).toEqual(["playerId"]);
    expect(fillPath("/games/v1/players/{playerId}", { playerId: "abc 123" })).toBe(
      "/games/v1/players/abc%20123"
    );
    expect(() => fillPath("/games/v1/players/{playerId}", {})).toThrow("Missing path parameter");
    expect(() => fillPath("/games/v1/players/{playerId}", { playerId: "../admin" })).toThrow(
      "Invalid path parameter"
    );
  });

  test("builds stable MCP tool names", () => {
    expect(toolName("games.scores.listWindow")).toBe("games_scores_list_window");
    expect(toolName("games.recall.linkPersona")).toBe("games_recall_link_persona");
  });
});

describe("MCP tools", () => {
  test("exposes one strict schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/games/v1/")).toBe(true);
    }
    const players = toolById("games.players.get");
    expect(players.inputSchema.safeParse({ playerId: "me" }).success).toBe(true);
    expect(players.inputSchema.safeParse({}).success).toBe(false);
    expect(players.inputSchema.safeParse({ playerId: "me", unexpected: 1 }).success).toBe(false);
  });

  test("handler executes the bound SDK method", async () => {
    const mcp = createMcpServer(client);
    const result = await mcp.callTool(toolName("games.stats.get"), {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("/games/v1/stats");
    const invalid = await toolById("games.snapshots.get").handler({});
    expect(invalid.isError).toBe(true);
  });
});

describe("HTTP client", () => {
  test("GET forwards path and query parameters with auth header", async () => {
    captured = [];
    const result = await client.call<{ path: string }>(
      "GET",
      "/games/v1/players/{playerId}",
      { playerId: "me", language: "en" }
    );
    expect(result.path).toBe("/games/v1/players/me");
    expect(captured[0]?.method).toBe("GET");
    expect(captured[0]?.query.language).toBe("en");
    expect(captured[0]?.body).toBe("");
  });

  test("POST serializes the JSON body", async () => {
    captured = [];
    await client.call("POST", "/games/v1/events", { language: "en" }, { timePeriods: [] });
    expect(captured[0]?.method).toBe("POST");
    expect(captured[0]?.body).toBe('{"timePeriods":[]}');
    expect(captured[0]?.query.language).toBe("en");
  });

  test("retries a 429 response and then succeeds", async () => {
    captured = [];
    const result = await client.call<{ retried: boolean }>("GET", "/games/v1/flaky");
    expect(result.retried).toBe(true);
    expect(captured.length).toBe(2);
  });

  test("raises ApiError for server failures", async () => {
    let error: unknown;
    try {
      await client.call("GET", "/games/v1/broken");
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(500);
  });

  test("returns undefined for an empty 204 body", async () => {
    const result = await client.call("GET", "/games/v1/empty");
    expect(result).toBeUndefined();
  });

  test("blocks cross-origin and non-http URLs", () => {
    expect(client.buildUrl("/games/v1/stats").href).toBe(`${baseUrl}/games/v1/stats`);
    const credentialed = new OrchidClient({ baseUrl: "http://user:pw@localhost:1" });
    expect(() => credentialed.buildUrl("/games/v1/stats")).toThrow("SSRF blocked");
    const fileClient = new OrchidClient({ baseUrl: "file:///etc" });
    expect(() => fileClient.buildUrl("/passwd")).toThrow();
  });
});
