import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SDKError,
  callTool,
  createClient,
  createTools,
  listTools,
  operationIdFor,
  pathParamNames,
} from "../src/index";

interface Received {
  method: string;
  pathname: string;
  search: string;
  body: string;
  contentType: string | null;
}

const received: Received[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      received.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        body,
        contentType: request.headers.get("content-type"),
      });
      if (url.pathname === "/boxscore") {
        return Response.json({ resource: "boxscore", resultSets: [] });
      }
      if (url.pathname === "/scoreboard") {
        return new Response("upstream failure", { status: 503 });
      }
      return Response.json({ ok: true, path: url.pathname, query: url.search });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("endpoint table", () => {
  test("SDK_ENDPOINTS covers every row with a unique operationId", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(90);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const first = SDK_ENDPOINTS[0];
    expect(first).toBeDefined();
    expect(first?.method).toBe("GET");
    expect(first?.path).toBe("/allstarballotpredictor");
  });

  test("operationIdFor and pathParamNames derive names from the path", () => {
    expect(operationIdFor("GET", "/boxscoreadvancedv2")).toBe("getBoxscoreadvancedv2");
    expect(operationIdFor("POST", "/team/{teamId}/game/{gameId}")).toBe("postTeamTeamIdGameGameId");
    expect(pathParamNames("/team/{teamId}/game/{gameId}")).toEqual(["teamId", "gameId"]);
    expect(pathParamNames("/videoStatus")).toEqual([]);
  });
});

describe("SDK client", () => {
  test("issues a GET request with query parameters", async () => {
    received.length = 0;
    const client = createClient({ baseUrl });
    const response = await client.request("GET", "/boxscore", {
      query: { GameID: "0021900001", StartPeriod: 1, Ignored: undefined },
    });
    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    expect(response.data).toEqual({ resource: "boxscore", resultSets: [] });
    expect(received[0]?.method).toBe("GET");
    expect(received[0]?.pathname).toBe("/boxscore");
    expect(received[0]?.search).toBe("?GameID=0021900001&StartPeriod=1");
  });

  test("call() resolves an operationId to its endpoint", async () => {
    received.length = 0;
    const client = createClient({ baseUrl });
    const response = await client.call("getPlaybyplay", {
      query: { GameID: "0021900001", StartPeriod: "1", EndPeriod: "4" },
    });
    expect(response.status).toBe(200);
    expect(received[0]?.pathname).toBe("/playbyplay");
    expect(received[0]?.search).toContain("GameID=0021900001");
  });

  test("fills path parameters and sends a JSON body", async () => {
    received.length = 0;
    const client = createClient({ baseUrl });
    const response = await client.request("POST", "/team/{teamId}/game/{gameId}", {
      pathParams: { teamId: 1610612738, gameId: "002 1900001" },
      body: { note: "box score" },
    });
    expect(response.status).toBe(200);
    expect(received[0]?.method).toBe("POST");
    expect(received[0]?.pathname).toBe("/team/1610612738/game/002%201900001");
    expect(received[0]?.contentType).toBe("application/json");
    expect(received[0]?.body).toBe(JSON.stringify({ note: "box score" }));
  });

  test("throws SDKError with the upstream status on failure", async () => {
    const client = createClient({ baseUrl });
    let caught: unknown = null;
    try {
      await client.request("GET", "/scoreboard", {
        query: { GameDate: "2020-01-01", LeagueID: "00", DayOffset: 0 },
      });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof SDKError).toBe(true);
    const sdkError = caught as SDKError;
    expect(sdkError.status).toBe(503);
    expect(sdkError.body).toBe("upstream failure");
  });

  test("rejects missing path parameters and unknown operations", async () => {
    const client = createClient({ baseUrl });
    await expect(client.request("GET", "/team/{teamId}")).rejects.toThrow(/missing path parameters/);
    await expect(client.call("notARealOperation")).rejects.toThrow(/unknown operation/);
  });

  test("honours an aborted signal", async () => {
    const client = createClient({ baseUrl });
    const controller = new AbortController();
    controller.abort();
    await expect(client.request("GET", "/videoStatus", { signal: controller.signal })).rejects.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per endpoint with a working Zod schema", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    const tool = MCP_TOOLS[0];
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ query: { GameID: "1" } }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ query: { nested: { a: 1 } } }).success).toBe(false);
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("generates path parameter schemas from the path template", () => {
    const tools = createTools({ baseUrl });
    expect(tools.length).toBe(SDK_ENDPOINTS.length);
    const tool = tools.find((entry) => entry.path === "/videoStatus");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ query: { LeagueID: "00" } }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ query: { LeagueID: true } }).success).toBe(true);
  });

  test("handler executes a request against the mock server", async () => {
    received.length = 0;
    const result = await callTool(
      "getBoxscore",
      { query: { GameID: "0021900001" } },
      { baseUrl }
    );
    expect(result.isError).toBeUndefined();
    expect(received[0]?.pathname).toBe("/boxscore");
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      resource: "boxscore",
      resultSets: [],
    });
  });

  test("handler reports upstream errors and schema failures", async () => {
    const failed = await callTool(
      "getScoreboard",
      { query: { GameDate: "2020-01-01", LeagueID: "00", DayOffset: 0 } },
      { baseUrl }
    );
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text).toContain("503");

    const invalid = await callTool("getBoxscore", { query: { bad: { nested: true } } }, { baseUrl });
    expect(invalid.isError).toBe(true);

    const unknown = await callTool("noSuchTool", {}, { baseUrl });
    expect(unknown.isError).toBe(true);
  });
});
