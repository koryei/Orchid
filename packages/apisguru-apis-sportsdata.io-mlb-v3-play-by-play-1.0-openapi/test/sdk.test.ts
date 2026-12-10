import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PlayByPlay,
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

const samplePlayByPlay: PlayByPlay = {
  Game: {
    GameID: 16905,
    GlobalGameID: 16905,
    HomeTeamID: 12,
    AwayTeamID: 8,
    GlobalHomeTeamID: 12,
    GlobalAwayTeamID: 8,
    Season: 2018,
    SeasonType: 1,
    IsClosed: true,
    HomeTeam: "Boston Red Sox",
    AwayTeam: "New York Yankees",
    HomeTeamRuns: 4,
    AwayTeamRuns: 2,
    Inning: 9,
    InningHalf: "F",
    Status: "Final",
    Innings: [{ InningID: 1, GameID: 16905, InningNumber: 1, AwayTeamRuns: 0, HomeTeamRuns: 1 }],
    SeriesInfo: { GameNumber: 1, HomeTeamWins: 0, AwayTeamWins: 0, MaxLength: 3 },
  },
  Plays: [
    {
      PlayID: 101,
      InningID: 1,
      InningNumber: 1,
      InningHalf: "B",
      Description: "Strikeout swinging",
      Strikeout: true,
      Outs: 1,
      Pitches: [{ PitchID: 1, PlayID: 101, Strike: true, Swinging: true, Outs: 1 }],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{format}/PlayByPlay/{gameid}",
      "GET /{format}/PlayByPlayDelta/{date}/{minutes}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("playByPlay hits the templated path and decodes the document", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePlayByPlay));
    const client = new OrchidClient({ fetch });
    const result = await client.playByPlay({ gameid: 16905 });
    expect(result.Game?.GameID).toBe(16905);
    expect(result.Plays).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/mlb/pbp/JSON/PlayByPlay/16905"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("playByPlay sends the subscription key header and honours the XML format", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePlayByPlay));
    const client = createClient({ fetch, apiKey: "sub-key" });
    await client.playByPlay({ gameid: "14620", format: "XML" });
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/mlb/pbp/XML/PlayByPlay/14620");
  });

  test("playByPlayDelta encodes date and minutes into the path", async () => {
    const { fetch, calls } = mockFetch(() => json([samplePlayByPlay]));
    const client = new OrchidClient({ fetch });
    const delta = await client.playByPlayDelta({ date: "2017-JUL-31", minutes: "all" });
    expect(delta).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/mlb/pbp/JSON/PlayByPlayDelta/2017-JUL-31/all"
    );
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.playByPlay({ gameid: "../../secrets" })).rejects.toThrow(
      "Invalid path parameter gameid"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects an unsupported response format", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.playByPlay({ gameid: 1, format: "YAML" as unknown as "JSON" })
    ).rejects.toThrow("Unsupported format");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(samplePlayByPlay)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.playByPlay({ gameid: 16905 });
    expect(result.Game?.IsClosed).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.playByPlayDelta({ date: "2017-JUL-31", minutes: 1 }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.playByPlay({ gameid: 1 })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.playByPlay({ gameid: 1 })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.playByPlay({ gameid: 1 }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/JSON/PlayByPlay/1")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection in the API key", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePlayByPlay));
    const client = new OrchidClient({ fetch, apiKey: "key\r\nX-Injected: 1" });
    await expect(client.playByPlay({ gameid: 1 })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /{format}/PlayByPlay/{gameid}",
      "GET /{format}/PlayByPlayDelta/{date}/{minutes}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("play_by_play handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePlayByPlay));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "play_by_play");
    if (!tool) {
      throw new Error("play_by_play tool missing");
    }
    const result = await tool.handler({ gameid: 16905, format: "JSON" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as PlayByPlay;
    expect(parsed.Game?.GameID).toBe(16905);
    expect(calls).toHaveLength(1);
  });

  test("play_by_play_delta validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("play_by_play_delta", { date: "31/07/2017", minutes: 1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("play_by_play_delta", {
      date: "2017-JUL-31",
      minutes: 5,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json([])).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
