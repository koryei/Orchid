import { describe, expect, test } from "bun:test";
import { ApiError, Bng2LatLongClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { ConvertCoordinatesInput, MCP_TOOLS, createConvertCoordinatesTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  status: "ok",
  easting: 326897,
  northing: 673919,
  latitude: 55.95271,
  longitude: -3.17227,
};

const ERROR_BODY = {
  status: "error",
  easting: 1,
  northing: 2,
  error: "Both <easting> and <northing> must be provided, must be positive integers, and must be within range.",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ status: "error", error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /bng2latlong/{easting}/{northing}", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/bng2latlong/{easting}/{northing}");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find(
      (entry) => entry.method === "GET" && entry.path === "/bng2latlong/{easting}/{northing}"
    );
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("convert_bng_to_latlong")?.path).toBe("/bng2latlong/{easting}/{northing}");
  });
});

describe("Bng2LatLongClient", () => {
  test("encodes easting and northing into the request path", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.convert({ easting: 326897, northing: 673919 });

    expect(result.latitude).toBeCloseTo(55.95271, 4);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://www.getthedata.com");
    expect(url.pathname).toBe("/bng2latlong/326897/673919");
  });

  test("honours a custom base URL with a path prefix", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new Bng2LatLongClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    await client.convert({ easting: 400000, northing: 300000 });

    expect(mock.calls[0]?.url).toBe("https://example.test/api/bng2latlong/400000/300000");
  });

  test("returns the error payload for out-of-range coordinates", async () => {
    const mock = makeFetch([jsonResponse(ERROR_BODY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.convert({ easting: 1, northing: 2 });

    expect(result.status).toBe("error");
    expect(result.error).toContain("positive integers");
  });

  test("rejects a negative or fractional coordinate before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.convert({ easting: -1, northing: 10 })).rejects.toThrow(
      "easting must be a non-negative integer"
    );
    await expect(client.convert({ easting: 1.5, northing: 10 })).rejects.toThrow(
      "easting must be a non-negative integer"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.convert({ easting: 326897, northing: 673919 });

    expect(result.status).toBe("ok");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.convert({ easting: 326897, northing: 673919 });

    expect(result.northing).toBe(673919);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.convert({ easting: 326897, northing: 673919 })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.convert({ easting: 326897, northing: 673919 })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF injection in custom headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });

    await expect(client.convert({ easting: 326897, northing: 673919 })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-HTTP base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.convert({ easting: 326897, northing: 673919 })).rejects.toThrow(
      "Unsupported protocol: file:"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("convert_bng_to_latlong handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createConvertCoordinatesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ easting: 326897, northing: 673919 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.longitude).toBeCloseTo(-3.17227, 4);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bng2latlong/326897/673919");
  });

  test("convert_bng_to_latlong schema rejects negative coordinates", () => {
    expect(ConvertCoordinatesInput.safeParse({ easting: -5, northing: 10 }).success).toBe(false);
  });

  test("convert_bng_to_latlong schema rejects unknown properties", () => {
    expect(ConvertCoordinatesInput.safeParse({ easting: 1, northing: 2, extra: true }).success).toBe(false);
  });
});
