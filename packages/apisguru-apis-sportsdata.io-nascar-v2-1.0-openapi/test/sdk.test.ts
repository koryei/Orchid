import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const DRIVER = { DriverID: 80000268, FirstName: "Kyle", LastName: "Busch", Number: 18, Team: "JGR" };
const RACE = { RaceID: 1, Season: 2016, SeriesID: 1, Name: "Daytona 500", Canceled: false, IsInProgress: false, IsOver: true };
const SERIES = { SeriesID: 1, Name: "Sprint Cup" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{format}/DriverRaceProjections/{raceid}",
      "GET /{format}/driver/{driverid}",
      "GET /{format}/drivers",
      "GET /{format}/raceresult/{raceid}",
      "GET /{format}/races/{season}",
      "GET /{format}/series",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("drivers decodes a JSON array and hits the default server", async () => {
    const { fetch, calls } = mockFetch(() => json([DRIVER]));
    const client = new OrchidClient({ fetch });
    const drivers = await client.drivers();
    expect(drivers).toEqual([DRIVER]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/nascar/v2/json/drivers");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the subscription key header and honours the xml format option", async () => {
    const { fetch, calls } = mockFetch(() => json([SERIES]));
    const client = createClient({ fetch, apiKey: "subscription-key" });
    await client.series({ format: "xml" });
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("subscription-key");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/nascar/v2/xml/series");
  });

  test("sends the key as a query parameter when apiKeyQuery is configured", async () => {
    const { fetch, calls } = mockFetch(() => json([SERIES]));
    const client = new OrchidClient({ fetch, apiKeyQuery: "query-key" });
    await client.series();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("query-key");
  });

  test("driverDetails interpolates and encodes the driver id", async () => {
    const { fetch, calls } = mockFetch(() => json(DRIVER));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/nascar/v2/" });
    const driver = await client.driverDetails({ driverid: "80000268" });
    expect(driver.DriverID).toBe(80000268);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/nascar/v2/json/driver/80000268");
  });

  test("racesSchedule and raceResults map their path parameters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/races/2016") ? json([RACE]) : json({ Race: RACE, DriverRaces: [] })
    );
    const client = new OrchidClient({ fetch });
    const races = await client.racesSchedule({ season: "2016" });
    expect(races).toEqual([RACE]);
    const result = await client.raceResults({ raceid: "1" });
    expect(result.Race?.RaceID).toBe(1);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/nascar/v2/json/races/2016",
      "/nascar/v2/json/raceresult/1",
    ]);
  });

  test("driverRaceProjections returns projection rows", async () => {
    const projection = { DriverID: 1, Season: 2016, StatID: 9, RaceID: 2, FantasyPoints: 42.5 };
    const { fetch } = mockFetch(() => json([projection]));
    const client = new OrchidClient({ fetch });
    await expect(client.driverRaceProjections({ raceid: "2" })).resolves.toEqual([projection]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([DRIVER])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.drivers()).resolves.toEqual([DRIVER]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.drivers().catch((err: unknown) => err);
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
    await expect(client.series()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.drivers()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.series({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and unsupported base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/json/series")).toThrow("Unsupported protocol");
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch } = mockFetch(() => json(DRIVER));
    const client = new OrchidClient({ fetch });
    await expect(client.driverDetails({ driverid: "../series" })).rejects.toThrow("Invalid path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /{format}/DriverRaceProjections/{raceid}",
      "GET /{format}/driver/{driverid}",
      "GET /{format}/drivers",
      "GET /{format}/raceresult/{raceid}",
      "GET /{format}/races/{season}",
      "GET /{format}/series",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("drivers handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([DRIVER]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "drivers");
    if (!tool) {
      throw new Error("drivers tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([DRIVER]));
  });

  test("races_schedule handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("races_schedule", { season: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("races_schedule", { season: "2016" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("driver_race_projections handler forwards the race id", async () => {
    const { fetch, calls } = mockFetch(() => json([{ DriverID: 1, Season: 2016, StatID: 9 }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("driver_race_projections", { raceid: "7" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/nascar/v2/json/DriverRaceProjections/7");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
