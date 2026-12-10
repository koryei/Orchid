import { describe, expect, test } from "bun:test";
import { AirportClient, ApiError, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client.js";
import { MCP_TOOLS, GetAirportInput, createGetAirportTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

function requestUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function createMockFetch(responses: readonly MockResponse[]): {
  fetch: FetchLike;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: requestUrl(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    const current = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    const payload = current.body === undefined ? "" : JSON.stringify(current.body);
    return new Response(payload, {
      status: current.status ?? 200,
      headers: { "Content-Type": "application/json", ...(current.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl, calls };
}

const AIRPORT = {
  ICAO: "EDDM",
  last_update: "2024-05-01T10:00:00Z",
  name: "Munich International Airport",
  url: "https://www.munich-airport.com",
};

describe("SDK endpoints", () => {
  test("SDK_ENDPOINTS covers the OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toEqual([
      {
        method: "GET",
        path: "/airportsapi/v1/airports/{icao_code}",
        operationId: "AirportApi_getAirport",
      },
    ]);
  });
});

describe("AirportClient", () => {
  test("getAirport targets the documented path and returns the airport", async () => {
    const mock = createMockFetch([{ body: AIRPORT }]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Api-Key": "demo" } });

    const airport = await client.getAirport({ icaoCode: "eddm" });

    expect(airport).toEqual(AIRPORT);
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.url).toBe(
      "https://airport-web.appspot.com/_ah/api/airportsapi/v1/airports/EDDM",
    );
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.headers.get("X-Api-Key")).toBe("demo");
  });

  test("getAirport honours a custom base URL", async () => {
    const mock = createMockFetch([{ body: AIRPORT }]);
    const client = new AirportClient({ baseUrl: "https://example.test/root/", fetch: mock.fetch });

    await client.getAirport({ icaoCode: "EDDF" });

    expect(mock.calls[0]?.url).toBe("https://example.test/root/airportsapi/v1/airports/EDDF");
  });

  test("getAirport rejects path traversal and control characters", async () => {
    const mock = createMockFetch([{ body: AIRPORT }]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAirport({ icaoCode: "../../secrets" })).rejects.toThrow(
      "forbidden characters",
    );
    await expect(client.getAirport({ icaoCode: "ED\r\nDM" })).rejects.toThrow(
      "forbidden characters",
    );
    await expect(client.getAirport({ icaoCode: "  " })).rejects.toThrow("must not be empty");
    expect(mock.calls).toHaveLength(0);
  });

  test("getAirport retries on 503 and then succeeds", async () => {
    const mock = createMockFetch([
      { status: 503, body: { error: "unavailable" } },
      { body: AIRPORT },
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const airport = await client.getAirport({ icaoCode: "EDDL" });

    expect(airport.name).toBe("Munich International Airport");
    expect(mock.calls).toHaveLength(2);
  });

  test("getAirport surfaces non-retryable failures as ApiError", async () => {
    const mock = createMockFetch([{ status: 404, body: { error: "unknown airport" } }]);
    const client = createClient({ fetch: mock.fetch, maxRetries: 1 });

    const failure = client.getAirport({ icaoCode: "XXXX" });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 404 });
    expect(mock.calls).toHaveLength(1);
  });

  test("getAirport aborts a hanging request after the timeout", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getAirport({ icaoCode: "EDDM" })).rejects.toThrow("aborted");
  });

  test("client rejects CRLF injection in configured headers", async () => {
    const mock = createMockFetch([{ body: AIRPORT }]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Api-Key": "a\r\nb" } });

    await expect(client.getAirport({ icaoCode: "EDDM" })).rejects.toThrow("CRLF");
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS exposes a strict Zod schema and executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.name).toBe("get_airport");
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/airportsapi/v1/airports/{icao_code}");
    expect(tool?.operationId).toBe("AirportApi_getAirport");
    expect(tool?.inputSchema.safeParse({ icaoCode: "EDDM" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ icaoCode: "EDDM", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ icaoCode: "" }).success).toBe(false);
    expect(typeof tool?.handler).toBe("function");
  });

  test("handler calls the SDK and returns the airport", async () => {
    const mock = createMockFetch([{ body: AIRPORT }]);
    const tool = createGetAirportTool({ fetch: mock.fetch });

    const result = await tool.handler({ icaoCode: "eddm" });

    expect(result).toEqual(AIRPORT);
    expect(mock.calls[0]?.url).toBe(
      "https://airport-web.appspot.com/_ah/api/airportsapi/v1/airports/EDDM",
    );
  });

  test("findTool locates the tool by name and GetAirportInput is strict", () => {
    expect(findTool("get_airport")?.name).toBe("get_airport");
    expect(findTool("missing_tool")).toBeUndefined();
    expect(() => GetAirportInput.parse({ icaoCode: "EDDM", unknown: 1 })).toThrow();
  });
});
