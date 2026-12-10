import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

describe("SDK endpoint manifest", () => {
  test("covers all 18 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain(
      "DELETE /games/v1management/applications/{applicationId}/players/hidden/{playerId}"
    );
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain(
      "GET /games/v1management/applications/{applicationId}/players/hidden"
    );
  });
});

describe("OrchidClient", () => {
  test("achievementsResetAll posts to the reset path and decodes the response", async () => {
    const payload = {
      kind: "gamesManagement#achievementResetAllResponse",
      results: [{ definitionId: "ach-1", updateOccurred: true }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.achievementsResetAll();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://gamesmanagement.googleapis.com/games/v1management/achievements/reset");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("achievementsReset encodes the achievement id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ definitionId: "a b", currentState: "REVEALED" }));
    const client = createClient({ fetch });
    const result = await client.achievementsReset("a b");
    expect(result.definitionId).toBe("a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/games/v1management/achievements/a%20b/reset");
  });

  test("listHiddenPlayers forwards paging and Google common query parameters", async () => {
    const payload = { kind: "gamesManagement#hiddenPlayerList", items: [], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.listHiddenPlayers(
      "app-1",
      { maxResults: 25, pageToken: "token-1" },
      { query: { prettyPrint: true, dollarXgafv: "2" } }
    );
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/games/v1management/applications/app-1/players/hidden");
    expect(url.searchParams.get("maxResults")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("token-1");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
  });

  test("hidePlayer and unhidePlayer hit the same path with POST and DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.hidePlayer("app-1", "me");
    await client.unhidePlayer("app-1", "me");
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
    expect(calls.every((call) => call.url.endsWith("/applications/app-1/players/hidden/me"))).toBe(true);
  });

  test("scoresResetMultipleForAllPlayers sends a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    await client.scoresResetMultipleForAllPlayers({ leaderboard_ids: ["lb-1", "lb-2"] });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ leaderboard_ids: ["lb-1", "lb-2"] });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ kind: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.scoresResetAll()).resolves.toEqual({ kind: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.eventsResetAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.achievementsReset("ach-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.scoresResetAll()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "https://gamesmanagement.googleapis.com" });
    expect(() => client.buildUrl("/games/{id}/reset", { id: "../admin" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/games/{id}/reset", {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/games")).toThrow(
      "Unsupported protocol"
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
    await expect(client.eventsResetAll({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("the hidden player listing handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [{ player: { playerId: "p1" } }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "applications_list_hidden_players");
    if (!tool) {
      throw new Error("applications_list_hidden_players tool missing");
    }
    const result = await tool.handler({ applicationId: "app-1", maxResults: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ items: [{ player: { playerId: "p1" } }] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxResults")).toBe("5");
  });

    test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("scores_reset", { leaderboardId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("scores_reset", { leaderboardId: "lb-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("body tools forward the JSON payload to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("events_reset_multiple_for_all_players", { event_ids: ["e1", "e2"] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ event_ids: ["e1", "e2"] });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });
});
