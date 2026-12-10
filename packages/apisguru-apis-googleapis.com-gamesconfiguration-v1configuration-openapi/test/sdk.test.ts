import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { GamesConfigurationApiError, GamesConfigurationClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): GamesConfigurationClient {
  return new GamesConfigurationClient({
    baseUrl: "https://gamesconfiguration.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("GamesConfigurationClient", () => {
  test("getAchievement issues a bearer-authenticated GET on the achievement path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { id: "ach-1", achievementType: "STANDARD" })
    );
    const client = makeClient(fetch);
    const achievement = await client.getAchievement("ach-1");
    expect(achievement).toEqual({ id: "ach-1", achievementType: "STANDARD" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://gamesconfiguration.googleapis.com/games/v1configuration/achievements/ach-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("updateAchievement sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "ach-1", stepsToUnlock: 3 }));
    const client = makeClient(fetch);
    const updated = await client.updateAchievement("ach-1", { id: "ach-1", stepsToUnlock: 3 });
    expect(updated.stepsToUnlock).toBe(3);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ id: "ach-1", stepsToUnlock: 3 });
  });

  test("deleteAchievement tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteAchievement("ach-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://gamesconfiguration.googleapis.com/games/v1configuration/achievements/ach-1");
  });

  test("listAchievements forwards paging query parameters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { items: [{ id: "ach-1" }], nextPageToken: "next" })
    );
    const client = makeClient(fetch);
    const page = await client.listAchievements("app-1", { maxResults: 5, pageToken: "cursor" });
    expect(page.items).toEqual([{ id: "ach-1" }]);
    expect(page.nextPageToken).toBe("next");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/games/v1configuration/applications/app-1/achievements");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
  });

  test("insertAchievement maps the xgafv parameter onto the wire name $.xgafv", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "ach-2" }));
    const client = makeClient(fetch);
    await client.insertAchievement("app-1", { id: "ach-2" }, { xgafv: "2", prettyPrint: true });
    const url = new URL(String(calls[0]?.url));
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("listLeaderboards targets the leaderboards collection", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { items: [] }));
    const client = makeClient(fetch);
    const page = await client.listLeaderboards("app-1");
    expect(page.items).toEqual([]);
    expect(calls[0]?.url).toBe(
      "https://gamesconfiguration.googleapis.com/games/v1configuration/applications/app-1/leaderboards"
    );
  });

  test("insertLeaderboard posts the leaderboard body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "lb-1", scoreOrder: "LARGER_IS_BETTER" }));
    const client = makeClient(fetch);
    const created = await client.insertLeaderboard("app-1", { id: "lb-1", scoreOrder: "LARGER_IS_BETTER" });
    expect(created.id).toBe("lb-1");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ id: "lb-1", scoreOrder: "LARGER_IS_BETTER" });
  });

  test("getLeaderboard and updateLeaderboard share the leaderboard path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "lb-1" }));
    const client = makeClient(fetch);
    await client.getLeaderboard("lb-1");
    await client.updateLeaderboard("lb-1", { id: "lb-1", scoreMin: "10" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://gamesconfiguration.googleapis.com/games/v1configuration/leaderboards/lb-1");
    expect(calls[1]?.url).toBe("https://gamesconfiguration.googleapis.com/games/v1configuration/leaderboards/lb-1");
  });

  test("deleteLeaderboard resolves on an empty response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteLeaderboard("lb-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { id: "ach-1" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const achievement = await client.getAchievement("ach-1");
    expect(achievement.id).toBe("ach-1");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { id: "lb-1" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const leaderboard = await client.getLeaderboard("lb-1");
    expect(leaderboard.id).toBe("lb-1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a GamesConfigurationApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Achievement not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getAchievement("missing").catch((caught: unknown) => caught);
    expect(err instanceof GamesConfigurationApiError).toBe(true);
    const apiError = err as GamesConfigurationApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Achievement not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new GamesConfigurationClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getAchievement("ach-1");
    await client.getLeaderboard("lb-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("sends the configured api key as a query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new GamesConfigurationClient({ fetch, maxRetries: 0, apiKey: "api-key-1" });
    await client.getAchievement("ach-1");
    expect(new URL(String(calls[0]?.url)).searchParams.get("key")).toBe("api-key-1");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://gamesconfiguration.googleapis.com",
      "/games/v1configuration/achievements/{achievementId}",
      { achievementId: "ach 1" },
      { maxResults: 10, pageToken: undefined }
    );
    expect(url).toBe("https://gamesconfiguration.googleapis.com/games/v1configuration/achievements/ach%201?maxResults=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://gamesconfiguration.googleapis.com", "/games/v1configuration/achievements/{achievementId}", {
        achievementId: "../admin",
      })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/games/v1configuration/achievements")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() =>
      buildUrl("https://gamesconfiguration.googleapis.com", "/games/v1configuration/achievements/{achievementId}")
    ).toThrow("Missing required path parameter: achievementId");
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://gamesconfiguration.googleapis.com", "/games/v1configuration/achievements", undefined, {
      fields: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_achievement_configuration handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "ach-1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_achievement_configuration", { achievementId: "ach-1" }, client);
    expect(result).toEqual({ id: "ach-1" });
    expect(calls[0]?.url).toBe("https://gamesconfiguration.googleapis.com/games/v1configuration/achievements/ach-1");
  });

  test("update_achievement_configuration validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "ach-1", stepsToUnlock: 2 }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "update_achievement_configuration",
      { achievementId: "ach-1", body: { id: "ach-1", stepsToUnlock: 2 } },
      client
    );
    expect(result).toEqual({ id: "ach-1", stepsToUnlock: 2 });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ id: "ach-1", stepsToUnlock: 2 });
  });

  test("list_achievement_configurations forwards paging parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { items: [{ id: "ach-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "list_achievement_configurations",
      { applicationId: "app-1", maxResults: 3 },
      client
    );
    expect(result).toEqual({ items: [{ id: "ach-1" }] });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/games/v1configuration/applications/app-1/achievements");
    expect(url.searchParams.get("maxResults")).toBe("3");
  });

  test("insert_leaderboard_configuration posts a nested score format", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "lb-1" }));
    const client = makeClient(fetch);
    const body = {
      id: "lb-1",
      draft: {
        name: { translations: [{ locale: "en_US", value: "High score" }] },
        scoreFormat: { numberFormatType: "NUMERIC", numDecimalPlaces: 2 },
      },
      scoreOrder: "LARGER_IS_BETTER",
    };
    const result = await callMcpTool(
      "insert_leaderboard_configuration",
      { applicationId: "app-1", body },
      client
    );
    expect(result).toEqual({ id: "lb-1" });
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("delete_leaderboard_configuration reports the deleted identifier", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    const result = await callMcpTool("delete_leaderboard_configuration", { leaderboardId: "lb-1" }, client);
    expect(result).toEqual({ deleted: true, leaderboardId: "lb-1" });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_achievement_configuration");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ achievementId: "ach-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ achievementId: "ach-1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "PUT", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join("packages", "apisguru-apis-googleapis.com-gamesconfiguration-v1configuration-openapi", "test")
      )
    ).toBe(true);
  });
});
