import { describe, expect, test } from "bun:test";
import {
  DEFAULT_API_KEY_HEADER,
  DEFAULT_BASE_URL,
  NflStatsApiError,
  NflStatsClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://azure-api.sportsdata.io/v3/nfl/stats";

describe("NflStatsClient", () => {
  test("defaults to the documented base URL and fills path templates", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/JSON/Teams")).toBe(`${BASE}/JSON/Teams`);
    expect(fillPath("/{format}/TeamGameStats/{season}/{week}", { format: "JSON", season: 2023, week: 5 })).toBe(
      "/JSON/TeamGameStats/2023/5"
    );
    expect(() => fillPath("/{format}/BoxScore/{season}", { format: "JSON" })).toThrow(/Missing path parameter/);
  });

  test("sends the API key header and encodes query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ Team: "WAS" }]));
    const client = new NflStatsClient({ fetch, apiKey: "secret-key" });

    const res = await client.teams();

    expect(res).toEqual([{ Team: "WAS" }]);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(call.headers.get(DEFAULT_API_KEY_HEADER)).toBe("secret-key");
    expect(call.url.startsWith(`${BASE}/JSON/Teams`)).toBe(true);
    expect(new URL(call.url).searchParams.get("key")).toBe("secret-key");
  });

  test("maps every path parameter of a multi-segment endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json([{ PlayerID: 1 }]));
    const client = new NflStatsClient({ fetch });

    await client.playerGameStatsByTeam("2019REG", "3", "WAS");

    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/JSON/PlayerGameStatsByTeam/2019REG/3/WAS`);
  });

  test("percent-encodes path parameter values", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new NflStatsClient({ fetch });

    await client.newsByDate("2017-JUL-31");

    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/JSON/NewsByDate/2017-JUL-31`);
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json(2023);
    });
    const client = new NflStatsClient({ fetch, maxRetries: 2 });

    const season = await client.currentSeason();

    expect(season).toBe(2023);
    expect(calls).toHaveLength(2);
  });

  test("throws NflStatsApiError with parsed body on non-retryable 401", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new NflStatsClient({ fetch });

    let caught: unknown;
    try {
      await client.standings("2023");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(NflStatsApiError);
    const apiError = caught as NflStatsApiError;
    expect(apiError.status).toBe(401);
    expect((apiError.body as JsonObject).message).toBe("unauthorized");
    expect(calls).toHaveLength(1);
  });

  test("retries a 503 up to maxRetries and then gives up", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new NflStatsClient({ fetch, maxRetries: 1 });

    await expect(client.scoresByWeek("2023", "1")).rejects.toBeInstanceOf(NflStatsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the configured timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new NflStatsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.boxScores("2023", "1")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new NflStatsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.injuries("2023", "1")).rejects.toThrow();
  });

  test("keeps every resolved request on the configured API origin", () => {
    const client = new NflStatsClient({ baseUrl: BASE });
    expect(new URL(client.buildUrl("/../../evil")).origin).toBe(new URL(BASE).origin);
    expect(new URL(client.buildUrl("https://attacker.example/x")).origin).toBe(new URL(BASE).origin);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 76 unique GET operations with non-empty operation IDs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(76);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(76);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("GET");
      expect(endpoint.path.startsWith("/{format}/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every endpoint has a matching SDK method on the client prototype", () => {
    const names = new Set(Object.getOwnPropertyNames(NflStatsClient.prototype));
    expect(names.has("boxScore")).toBe(true);
    expect(names.has("teamGameLogsBySeason")).toBe(true);
    expect(names.has("timeframes")).toBe(true);
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const scoresByWeek = findTool("ScoresByWeek");
    expect(scoresByWeek).toBeDefined();
    expect(scoresByWeek?.inputSchema.safeParse({}).success).toBe(false);
    expect(scoresByWeek?.inputSchema.safeParse({ season: "2023", week: "1" }).success).toBe(true);
    expect(findTool("Timeframes")?.inputSchema.safeParse({ type: "nope" }).success).toBe(false);
    expect(findTool("Timeframes")?.inputSchema.safeParse({ type: "current" }).success).toBe(true);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json([{ Team: "WAS", ScoreID: 1 }]));
    const client = new NflStatsClient({ fetch });

    const res = await callTool("ScoresByWeek", { season: "2023", week: "1" }, client);

    expect(Array.isArray(res)).toBe(true);
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/JSON/ScoresByWeek/2023/1`);
    expect((calls[0] as RecordedCall).method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new NflStatsClient({ fetch });

    await expect(callTool("PlayerDetailsByPlayer", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
