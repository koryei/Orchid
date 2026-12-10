import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, WorldTimeClient, createClient } from "../src/client.js";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
}

const SAMPLE_DATE_TIME = {
  abbreviation: "BST",
  client_ip: "203.0.113.7",
  datetime: "2021-01-08T12:34:56.789012+00:00",
  day_of_week: 5,
  day_of_year: 8,
  dst: false,
  dst_from: "2021-03-28T01:00:00+00:00",
  dst_offset: 0,
  dst_until: "2021-10-31T01:00:00+00:00",
  raw_offset: 0,
  timezone: "Europe/London",
  unixtime: 1610109296,
  utc_datetime: "2021-01-08T12:34:56.789012+00:00",
  utc_offset: "+00:00",
  week_number: 1,
};

const SAMPLE_TIMEZONES = ["Europe/London", "Europe/Paris", "America/New_York"];

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({ url: String(input), method: init?.method ?? "GET", accept: headers.get("Accept") });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 12 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(12);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /ip");
    expect(keys).toContain("GET /ip/{ipv4}.txt");
    expect(keys).toContain("GET /timezone/{area}/{location}/{region}.txt");
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe("GET");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors the SDK manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(12);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("WorldTimeClient", () => {
  test("getIp requests /ip and parses the datetime payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATE_TIME)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getIp();

    expect(result.timezone).toBe("Europe/London");
    expect(result.unixtime).toBe(1610109296);
    expect(result.day_of_week).toBe(5);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://worldtimeapi.org/api/ip");
    expect(call?.accept).toBe("application/json");
  });

  test("getIpText returns the raw text body with a text/plain accept header", async () => {
    const mock = makeFetch([textResponse("abbreviation: BST\ntimezone: Europe/London\n")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getIpText();

    expect(result).toContain("Europe/London");
    expect(mock.calls[0]?.accept).toBe("text/plain");
    expect(mock.calls[0]?.url).toBe("https://worldtimeapi.org/api/ip.txt");
  });

  test("path parameters are encoded into the URL", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATE_TIME), jsonResponse(SAMPLE_TIMEZONES)]);
    const client = new WorldTimeClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });

    await client.getIpForIpv4({ ipv4: "8.8.8.8" });
    await client.listTimezonesForArea({ area: "Europe" });

    expect(mock.calls[0]?.url).toBe("https://example.test/api/ip/8.8.8.8");
    expect(mock.calls[1]?.url).toBe("https://example.test/api/timezone/Europe");
  });

  test("nested timezone endpoints build the expected paths", async () => {
    const mock = makeFetch([
      jsonResponse(SAMPLE_DATE_TIME),
      textResponse("timezone: America/Argentina/Buenos_Aires"),
      jsonResponse(SAMPLE_DATE_TIME),
    ]);
    const client = createClient({ fetch: mock.fetch });

    await client.getTimeForLocation({ area: "Europe", location: "London" });
    await client.getTimeForLocationText({ area: "America", location: "Argentina" });
    await client.getTimeForRegion({ area: "America", location: "Argentina", region: "Buenos_Aires" });

    expect(mock.calls[0]?.url).toBe("https://worldtimeapi.org/api/timezone/Europe/London");
    expect(mock.calls[1]?.url).toBe("https://worldtimeapi.org/api/timezone/America/Argentina.txt");
    expect(mock.calls[2]?.url).toBe(
      "https://worldtimeapi.org/api/timezone/America/Argentina/Buenos_Aires"
    );
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_TIMEZONES),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listTimezones();

    expect(result.length).toBe(3);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE_DATE_TIME),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getTimeForRegion({
      area: "Europe",
      location: "London",
      region: "Region",
    });

    expect(result.abbreviation).toBe("BST");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "unknown location" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listTimezonesForArea({ area: "Nowhere" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects malformed JSON from a 200 response", async () => {
    const mock = makeFetch([textResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getIp()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal segments before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TIMEZONES)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listTimezonesForArea({ area: ".." })).rejects.toThrow("Invalid area");
    await expect(client.getIpForIpv4({ ipv4: "" })).rejects.toThrow("ipv4 is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATE_TIME)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.getIp()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP tool handlers", () => {
  test("get_ip_time handler validates empty input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATE_TIME)]);
    const server = createMcpServer(new WorldTimeClient({ fetch: mock.fetch }));
    const result = await server.callTool("get_ip_time", {});

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Europe/London");
    expect(mock.calls.length).toBe(1);
  });

  test("get_time_for_region handler passes path parameters through", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATE_TIME)]);
    const tools = createMcpTools(new WorldTimeClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.path === "/timezone/{area}/{location}/{region}");
    expect(tool).toBeDefined();

    const parsed = tool?.inputSchema.safeParse({
      area: "Europe",
      location: "London",
      region: "Region",
    });
    expect(parsed?.success).toBe(true);

    const result = await tool?.handler({ area: "Europe", location: "London", region: "Region" });
    expect(result?.isError).toBeUndefined();
    expect(mock.calls[0]?.url).toBe(
      "https://worldtimeapi.org/api/timezone/Europe/London/Region"
    );
  });

  test("schemas reject unknown properties and empty area values", () => {
    const tools = createMcpTools(new WorldTimeClient());
    const areaTool = tools.find((entry) => entry.path === "/timezone/{area}");
    expect(areaTool?.inputSchema.safeParse({ area: "" }).success).toBe(false);
    expect(areaTool?.inputSchema.safeParse({ area: "Europe", extra: 1 }).success).toBe(false);
    expect(areaTool?.inputSchema.safeParse({ area: "Europe" }).success).toBe(true);
  });

  test("handlers surface API failures as isError results", async () => {
    const mock = makeFetch([jsonResponse({ error: "boom" }, 400)]);
    const server = createMcpServer(new WorldTimeClient({ fetch: mock.fetch, baseDelayMs: 1 }));
    const result = await server.callTool("list_timezones", {});

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toStartWith("400:");
  });

  test("callTool reports unknown tool names", async () => {
    const server = createMcpServer(new WorldTimeClient({ fetch: makeFetch([]).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });

  test("listTools exposes every tool with a strict schema", () => {
    const server = createMcpServer(new WorldTimeClient());
    const listed = server.listTools();
    expect(listed.length).toBe(12);
    for (const entry of listed) {
      expect(typeof entry.description).toBe("string");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });
});
