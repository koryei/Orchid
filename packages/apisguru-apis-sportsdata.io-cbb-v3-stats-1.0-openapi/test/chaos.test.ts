import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

/**
 * Stateful chaos mock: a real HTTP server whose behaviour changes per request.
 * Each scenario key holds a mutable queue of replies consumed in order; the
 * last entry of a queue is repeated once the queue is drained.
 */
type Reply =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "raw"; status: number; text: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number; headers?: Record<string, string> }
  | { kind: "hang"; ms: number };

const BASE_PATH = "/v3/cbb/stats";
const queues = new Map<string, Reply[]>();
const hits: { path: string; key: string }[] = [];

/** Scenario key: the endpoint's first segment after the `{format}` segment. */
function keyOf(pathname: string): string {
  const relative = pathname.startsWith(BASE_PATH) ? pathname.slice(BASE_PATH.length) : pathname;
  const segments = relative.split("/").filter(Boolean);
  return segments[1] ?? "root";
}

function scenario(key: string, replies: Reply[]): void {
  queues.set(key, [...replies]);
}

function hitsSince(start: number, key: string): number {
  return hits.slice(start).filter((entry) => entry.key === key).length;
}

function nextReply(key: string): Reply {
  const queue = queues.get(key);
  if (!queue || queue.length === 0) {
    return { kind: "json", status: 200, body: { ok: true } };
  }
  if (queue.length === 1) {
    return queue[0] as Reply;
  }
  return queue.shift() as Reply;
}

function toResponse(reply: Reply): Response {
  switch (reply.kind) {
    case "json":
      return new Response(JSON.stringify(reply.body), {
        status: reply.status,
        headers: { "Content-Type": "application/json", ...reply.headers },
      });
    case "raw":
      return new Response(reply.text, {
        status: reply.status,
        headers: { "Content-Type": "application/json", ...reply.headers },
      });
    case "empty":
      return new Response(null, { status: reply.status, headers: reply.headers });
    default:
      return new Response("never", { status: 500 });
  }
}

let server: ReturnType<typeof Bun.serve>;
let origin = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url);
      const key = keyOf(url.pathname);
      hits.push({ path: url.pathname, key });
      const reply = nextReply(key);
      if (reply.kind === "hang") {
        await new Promise((resolve) => setTimeout(resolve, reply.ms));
        return new Response("late", { status: 200 });
      }
      return toResponse(reply);
    },
  });
  origin = `http://127.0.0.1:${server.port}${BASE_PATH}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: ClientOptions = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: origin,
    baseDelayMs: 1,
    maxRetries: 2,
    timeoutMs: 400,
    ...overrides,
  });
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("retries a 429 with Retry-After then returns the payload", async () => {
    const start = hits.length;
    scenario("teams", [
      { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "1" } },
      { kind: "json", status: 200, body: [{ TeamID: 1, GlobalTeamID: 1, Active: true }] },
    ]);
    const teams = await client().teams();
    expect(teams).toHaveLength(1);
    expect(hitsSince(start, "teams")).toBe(2);
  });

  test("exhausted 429 retries surface an ApiError with the status and body", async () => {
    const start = hits.length;
    scenario("Stadiums", [
      { kind: "json", status: 429, body: { message: "quota" }, headers: { "Retry-After": "0" } },
    ]);
    const error = await client({ maxRetries: 1 })
      .stadiums()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "quota" });
    }
    expect(hitsSince(start, "Stadiums")).toBe(2);
  });

  test("a Retry-After delay survives a burst of concurrent callers", async () => {
    scenario("CurrentSeason", [
      { kind: "json", status: 429, body: {}, headers: { "Retry-After": "0" } },
      { kind: "json", status: 200, body: { Season: 2023, StartYear: 2022, EndYear: 2023 } },
    ]);
    const shared = client();
    const results = await Promise.all([shared.currentSeason(), shared.currentSeason()]);
    expect(results.map((season) => season.Season)).toEqual([2023, 2023]);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("recovers from a 502 followed by a 200", async () => {
    const start = hits.length;
    scenario("InjuredPlayers", [
      { kind: "raw", status: 502, text: "<html>bad gateway</html>" },
      { kind: "json", status: 200, body: [] },
    ]);
    await expect(client().injuredPlayers()).resolves.toEqual([]);
    expect(hitsSince(start, "InjuredPlayers")).toBe(2);
  });

  test("recovers from a 503 then a 504 then a 200", async () => {
    const start = hits.length;
    scenario("LeagueHierarchy", [
      { kind: "json", status: 503, body: {} },
      { kind: "json", status: 504, body: {} },
      { kind: "json", status: 200, body: [{ ConferenceID: 1, Name: "ACC" }] },
    ]);
    const hierarchy = await client({ maxRetries: 3 }).leagueHierarchy();
    expect(hierarchy[0]?.Name).toBe("ACC");
    expect(hitsSince(start, "LeagueHierarchy")).toBe(3);
  });

  test("a persistent 504 fails with ApiError(504) after all retries", async () => {
    const start = hits.length;
    scenario("Players", [{ kind: "json", status: 504, body: { message: "timeout" } }]);
    const error = await client({ maxRetries: 2 })
      .playerDetailsByActive()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(hitsSince(start, "Players")).toBe(3);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    scenario("BoxScore", [{ kind: "hang", ms: 1500 }]);
    const started = performance.now();
    const error = await client({ timeoutMs: 60, maxRetries: 0 })
      .boxScore({ gameid: "1" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  test("the caller signal aborts an in-flight request", async () => {
    scenario("GamesByDate", [{ kind: "hang", ms: 1500 }]);
    const controller = new AbortController();
    const pending = client({ maxRetries: 0, timeoutMs: 5000 })
      .gamesByDate({ date: "2020-JAN-01" }, { signal: controller.signal })
      .catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 30);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
  });

  test("an already aborted signal still settles instead of hanging", async () => {
    scenario("Tournament", [{ kind: "hang", ms: 1500 }]);
    const controller = new AbortController();
    controller.abort();
    const started = performance.now();
    const error = await client({ maxRetries: 0, timeoutMs: 5000 })
      .tournamentHierarchy({ season: "2020" }, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is returned verbatim as text", async () => {
    scenario("TeamSeasonStats", [{ kind: "raw", status: 200, text: '{"StatID": 1, ' }]);
    const result = await client().teamSeasonStats({ season: "2020" });
    expect(result as unknown as string).toBe('{"StatID": 1, ');
  });

  test("malformed JSON on a 500 keeps the raw body on the ApiError", async () => {
    scenario("PlayerSeasonStats", [{ kind: "raw", status: 500, text: '{"broken":' }]);
    const error = await client({ maxRetries: 0 })
      .playerSeasonStats({ season: "2020" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe('{"broken":');
    }
  });

  test("an empty 204 resolves to undefined without throwing", async () => {
    scenario("Games", [{ kind: "empty", status: 204 }]);
    const result = await client().schedules({ season: "2020" });
    expect(result).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    scenario("Player", [{ kind: "empty", status: 200 }]);
    await expect(client().playerDetailsByPlayer({ playerid: "1" })).resolves.toBeUndefined();
  });
});

describe("chaos: MCP dispatch under faults", () => {
  test("MCP tool reports a retried 503 as a successful payload", async () => {
    scenario("teams", [
      { kind: "json", status: 503, body: {} },
      { kind: "json", status: 200, body: [{ TeamID: 3 }] },
    ]);
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.name === "teams");
    if (!tool) {
      throw new Error("teams tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"TeamID":3}]');
  });

  test("MCP tool surfaces a timeout as an error result", async () => {
    scenario("Stadiums", [{ kind: "hang", ms: 1500 }]);
    const mcp = createMcpServer(client({ timeoutMs: 50, maxRetries: 0 }));
    const result = await mcp.callTool("stadiums", {});
    expect(result.isError).toBe(true);
  });

  test("MCP tool survives a malformed JSON body", async () => {
    scenario("teams", [{ kind: "raw", status: 200, text: "not-json" }]);
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("teams", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("not-json");
  });

  test("MCP rejects a path traversal payload before hitting the network", async () => {
    const before = hits.length;
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("player_details_by_team", { team: "../admin" });
    expect(result.isError).toBe(true);
    expect(hits.length).toBe(before);
  });
});

describe("chaos: stateful multi-request sequences", () => {
  test("a flapping endpoint converges across successive calls", async () => {
    const start = hits.length;
    scenario("PlayerSeasonStatsByTeam", [
      { kind: "json", status: 503, body: {} },
      { kind: "json", status: 502, body: {} },
      { kind: "json", status: 200, body: [{ StatID: 1 }] },
    ]);
    const shared = client({ maxRetries: 3 });
    const first = await shared.playerSeasonStatsByTeam({ season: "2020", team: "DUKE" });
    const second = await shared.playerSeasonStatsByTeam({ season: "2020", team: "DUKE" });
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(hitsSince(start, "PlayerSeasonStatsByTeam")).toBe(4);
  });

  test("interleaved endpoints keep independent retry state", async () => {
    scenario("BoxScores", [
      { kind: "json", status: 503, body: {} },
      { kind: "json", status: 200, body: [] },
    ]);
    scenario("TeamGameStatsByDate", [{ kind: "json", status: 200, body: [{ StatID: 9, IsGameOver: false }] }]);
    const shared = client();
    const [boxes, teamStats] = await Promise.all([
      shared.boxScoresByDate({ date: "2020-JAN-01" }),
      shared.teamGameStatsByDate({ date: "2020-JAN-01" }),
    ]);
    expect(boxes).toEqual([]);
    expect(teamStats[0]?.StatID).toBe(9);
  });

  test("a 401 is never retried", async () => {
    const start = hits.length;
    scenario("GamesByDate", [{ kind: "json", status: 401, body: { message: "bad key" } }]);
    await expect(client({ maxRetries: 3 }).gamesByDate({ date: "2020-JAN-01" })).rejects.toThrow("HTTP 401");
    expect(hitsSince(start, "GamesByDate")).toBe(1);
  });
});
