import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OpenCageClient,
  SDK_ENDPOINTS,
  createClient,
  type GeocodePayload,
  type GeocodeResponse,
} from "../src/client.js";
import { GeocodeInput, MCP_TOOLS, createGeocodeTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  documentation: "https://opencagedata.com/api",
  licenses: [{ name: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/" }],
  rate: { limit: 2500, remaining: 2499, reset: 1_700_000_000 },
  results: [
    {
      annotations: { timezone: { name: "Europe/Berlin" } },
      bounds: {
        northeast: { lat: 52.53, lng: 13.42 },
        southwest: { lat: 52.5, lng: 13.38 },
      },
      components: { city: "Berlin", country: "Germany", country_code: "de" },
      confidence: 9,
      formatted: "Berlin, Germany",
      geometry: { lat: 52.5170365, lng: 13.3888599 },
    },
  ],
  status: { code: 200, message: "OK" },
  stay_informed: { blog: "https://blog.opencagedata.com", twitter: "https://twitter.com/opencagedata" },
  thanks: "For using an OpenCage API",
  timestamp: { created_http: "Tue, 14 Nov 2023 22:13:20 GMT", created_unix: 1_700_000_000 },
  total_results: 1,
};

function asJson(payload: GeocodePayload): GeocodeResponse {
  if (typeof payload === "string") {
    throw new Error("expected a JSON payload");
  }
  return payload;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200, contentType = "application/json"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ status: { code: 500 } }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /v{version}/{format}", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/v{version}/{format}");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/v{version}/{format}");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("geocode")?.path).toBe("/v{version}/{format}");
  });
});

describe("OpenCageClient", () => {
  test("builds the path from version and format and forwards query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = asJson(
      await client.geocode({
        q: "Berlin",
        key: "app-key",
        version: 1,
        format: "json",
        limit: 5,
        no_annotations: true,
        countrycode: "de",
      }),
    );

    expect(result.results?.[0]?.formatted).toBe("Berlin, Germany");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.opencagedata.com");
    expect(url.pathname).toBe("/geocode/v1/json");
    expect(url.searchParams.get("q")).toBe("Berlin");
    expect(url.searchParams.get("key")).toBe("app-key");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("no_annotations")).toBe("true");
    expect(url.searchParams.get("countrycode")).toBe("de");
    expect(url.searchParams.has("pretty")).toBe(false);
  });

  test("defaults to version 1 and the json format", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new OpenCageClient({ fetch: mock.fetch, baseUrl: "https://example.test/geocode" });
    await client.geocode({ q: "52.5,13.4", key: "k" });

    expect(mock.calls[0]?.url).toStartWith("https://example.test/geocode/v1/json?");
  });

  test("returns the raw document for the xml response format", async () => {
    const mock = makeFetch([rawResponse("<response><status>200</status></response>", 200, "application/xml")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.geocode({ q: "Berlin", key: "k", format: "xml" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/geocode/v1/xml");
    expect(typeof result).toBe("string");
    expect(result).toContain("<status>200</status>");
  });

  test("parses the full geocoding payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = asJson(await client.geocode({ q: "Berlin", key: "k" }));

    expect(result.status?.code).toBe(200);
    expect(result.total_results).toBe(1);
    expect(result.rate?.remaining).toBe(2499);
    expect(result.licenses?.[0]?.name).toBe("CC BY-SA 4.0");
    expect(result.timestamp?.created_unix).toBe(1_700_000_000);
    expect(result.stay_informed?.twitter).toContain("opencagedata");
    expect(result.results?.[0]?.geometry?.lat).toBeCloseTo(52.5170365);
    expect(result.results?.[0]?.bounds?.northeast?.lng).toBe(13.42);
    expect(result.results?.[0]?.confidence).toBe(9);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ status: { code: 402, message: "rate limited" } }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = asJson(await client.geocode({ q: "Berlin", key: "k" }));

    expect(result.status?.message).toBe("OK");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ status: { code: 503 } }, 503),
      jsonResponse({ status: { code: 503 } }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = asJson(await client.geocode({ q: "Berlin", key: "k" }));

    expect(result.results?.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ status: { code: 401, message: "invalid key" } }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.geocode({ q: "Berlin", key: "k" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 JSON response is malformed", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.geocode({ q: "Berlin", key: "k" })).rejects.toBeInstanceOf(ApiError);
  });

  test("unwraps a JSONP response body", async () => {
    const mock = makeFetch([rawResponse(`callback(${JSON.stringify(SAMPLE)})`)]);
    const client = createClient({ fetch: mock.fetch });
    const result = asJson(await client.geocode({ q: "Berlin", key: "k", jsonp: "callback" }));

    expect(result.total_results).toBe(1);
  });

  test("rejects a missing key or query before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.geocode({ q: "Berlin", key: "" })).rejects.toThrow("key is required");
    await expect(client.geocode({ q: "", key: "k" })).rejects.toThrow("q is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported response format", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.geocode({ q: "Berlin", key: "k", format: "pdf" })).rejects.toThrow(
      "format must be one of",
    );
    await expect(client.geocode({ q: "Berlin", key: "k", format: "json;drop" })).rejects.toThrow(
      "format must be one of",
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF injection attempt in custom headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });

    await expect(client.geocode({ q: "Berlin", key: "k" })).rejects.toThrow("Invalid CRLF");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("geocode handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGeocodeTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ q: "Berlin", key: "k", proximity: "52.5,13.4" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = asJson(await tool.handler(parsed.data));
    expect(result.status?.code).toBe(200);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/geocode/v1/json");
    expect(url.searchParams.get("proximity")).toBe("52.5,13.4");
  });

  test("geocode schema rejects an empty key and unknown properties", () => {
    expect(GeocodeInput.safeParse({ q: "Berlin", key: "" }).success).toBe(false);
    expect(GeocodeInput.safeParse({ q: "Berlin", key: "k", unexpected: true }).success).toBe(false);
    expect(GeocodeInput.safeParse({ q: "Berlin", key: "k", limit: 101 }).success).toBe(false);
  });
});
