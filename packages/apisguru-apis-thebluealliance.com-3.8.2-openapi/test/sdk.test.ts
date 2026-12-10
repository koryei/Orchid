import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TBAClient,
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

const teamPayload = {
  key: "frc254",
  name: "The Cheesy Poofs",
  team_number: 254,
  nickname: "Cheesy Poofs",
  city: "San Jose",
  state_prov: "CA",
  country: "USA",
  rookie_year: 1999,
};

const eventPayload = {
  key: "2016nytr",
  name: "New York Tech Valley Regional",
  event_code: "nytr",
  event_type: 0,
  event_type_string: "Regional",
  start_date: "2016-03-10",
  end_date: "2016-03-12",
  year: 2016,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(65);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(65);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(65);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/district/{district_key}/events",
      operationId: "getDistrictEvents",
    });
    expect(SDK_ENDPOINTS[SDK_ENDPOINTS.length - 1]?.path).toBe("/teams/{year}/{page_num}/simple");
  });
});

describe("TBAClient", () => {
  test("getTeam hits /team/{team_key} and sends the auth key header", async () => {
    const { fetch, calls } = mockFetch(() => json(teamPayload));
    const client = new TBAClient({ fetch, apiKey: "secret-key" });
    const team = await client.getTeam("frc254");
    expect(team.team_number).toBe(254);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://www.thebluealliance.com/api/v3/team/frc254");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-TBA-Auth-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEvent merges the base path of a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(eventPayload));
    const client = new TBAClient({ fetch, baseUrl: "https://example.test/api/v3/" });
    const event = await client.getEvent("2016nytr");
    expect(event.event_code).toBe("nytr");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v3/event/2016nytr");
  });

  test("numeric path parameters and multi-segment paths are encoded", async () => {
    const { fetch, calls } = mockFetch(() => json([teamPayload]));
    const client = createClient({ fetch });
    const teams = await client.getTeamsByYear(2016, 3);
    expect(teams).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/teams/2016/3");
    await client.getTeamMediaByTagYear("frc254", "cdphotothread", 2016);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/api/v3/team/frc254/media/tag/cdphotothread/2016"
    );
  });

  test("ifNoneMatch is forwarded as the If-None-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ current_season: 2024, max_season: 2024, is_datafeed_down: false, down_events: [] }));
    const client = new TBAClient({ fetch });
    const status = await client.getStatus({ ifNoneMatch: "W/\"abc\"" });
    expect(status.current_season).toBe(2024);
    expect(calls[0]?.headers.get("If-None-Match")).toBe("W/\"abc\"");
  });

  test("call dispatches by operation id and rejects unknown operations", async () => {
    const { fetch, calls } = mockFetch(() => json([teamPayload]));
    const client = new TBAClient({ fetch });
    const teams = await client.call<unknown[]>("getEventTeamsKeys", { event_key: "2016nytr" });
    expect(teams).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/event/2016nytr/teams/keys");
    await expect(client.call("nope", {})).rejects.toThrow("Unknown operation: nope");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new TBAClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getTeam("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getTeam("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/team/{team_key}")).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new TBAClient({ baseUrl: "ftp://example.test" }).buildUrl("/status")).toThrow(
      "Unsupported protocol"
    );
    const client = new TBAClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/status").toString()).toBe("https://example.test/api/status");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([teamPayload])
    );
    const client = new TBAClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTeams(0)).resolves.toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new TBAClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTeams(0).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new TBAClient({ fetch, maxRetries: 3 });
    await expect(client.getTeam("frc0")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TBAClient({ fetch, maxRetries: 0 });
    await expect(client.getStatus()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new TBAClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.getStatus({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new TBAClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getStatus()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_status handler executes the SDK call", async () => {
    const payload = { current_season: 2024, max_season: 2024, is_datafeed_down: false, down_events: [] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new TBAClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_status");
    if (!tool) {
      throw new Error("get_status tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("get_team validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new TBAClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_team", { team_key: "../secret" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool("get_team", {});
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("get_team", { team_key: "frc254" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("year parameters must be numeric and are validated before dispatch", async () => {
    const { fetch, calls } = mockFetch(() => json([teamPayload]));
    const server = createMcpServer(new TBAClient({ fetch }));
    const bad = await server.callTool("get_teams_by_year", { year: "abc", page_num: 0 });
    expect(bad.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const good = await server.callTool("get_teams_by_year", { year: 2016, page_num: 0 });
    expect(good.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/teams/2016/0");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TBAClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-thebluealliance.com-3.8.2-openapi");
    expect(server.version).toBe("3.8.2");
  });
});
