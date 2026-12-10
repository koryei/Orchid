import { describe, expect, test } from "bun:test";
import { ApiError, GravityClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  GeoidHeightInput,
  GravityAnomalyInput,
  MCP_TOOLS,
  createGeoidHeightTool,
  createGravityAnomalyTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  apiKey: string | null;
  accept: string | null;
}

const HEIGHT_SAMPLE = { height: { units: "m", value: 45.88107058892659 } };

const ANOMALY_SAMPLE = {
  eta: { units: "arcsec", value: -0.9413662219916251 },
  gravity_anomaly: { units: "mGal", value: 27.954737031742376 },
  xi: { units: "arcsec", value: 1.371151956763653 },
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      apiKey: headers.get("API-Key"),
      accept: headers.get("accept"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers both EGM2008 operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /egm2008/geoid_height");
    expect(keys).toContain("GET /egm2008/gravity_anomaly");
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers both EGM2008 operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(2);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /egm2008/geoid_height");
    expect(keys).toContain("GET /egm2008/gravity_anomaly");
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
    expect(findTool("egm2008_geoid_height")?.path).toBe("/egm2008/geoid_height");
    expect(findTool("egm2008_gravity_anomaly")?.path).toBe("/egm2008/gravity_anomaly");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("GravityClient", () => {
  test("requests the geoid height endpoint with latitude and longitude", async () => {
    const mock = makeFetch([jsonResponse(HEIGHT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.geoidHeight({ latitude: -45, longitude: 45 });

    expect(result.height?.value).toBeCloseTo(45.881, 3);
    expect(result.height?.units).toBe("m");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    expect(call?.apiKey).toBe("secret-key");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://gravity.amentum.io");
    expect(url.pathname).toBe("/egm2008/geoid_height");
    expect(url.searchParams.get("latitude")).toBe("-45");
    expect(url.searchParams.get("longitude")).toBe("45");
  });

  test("requests the gravity anomaly endpoint and parses every component", async () => {
    const mock = makeFetch([jsonResponse(ANOMALY_SAMPLE)]);
    const client = new GravityClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.gravityAnomaly({ latitude: 12.5, longitude: -73.25 });

    expect(result.gravity_anomaly?.units).toBe("mGal");
    expect(result.gravity_anomaly?.value).toBeCloseTo(27.9547, 3);
    expect(result.xi?.value).toBeCloseTo(1.3711, 3);
    expect(result.eta?.value).toBeCloseTo(-0.9413, 3);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/egm2008/gravity_anomaly");
    expect(url.searchParams.get("latitude")).toBe("12.5");
    expect(url.searchParams.get("longitude")).toBe("-73.25");
    expect(mock.calls[0]?.apiKey).toBeNull();
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(HEIGHT_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.geoidHeight({ latitude: 0, longitude: 0 });

    expect(result.height?.units).toBe("m");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 502 and a 503 before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(ANOMALY_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.gravityAnomaly({ latitude: 45, longitude: -45 });

    expect(result.xi?.units).toBe("arcsec");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid key" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.geoidHeight({ latitude: 1, longitude: 2 })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.gravityAnomaly({ latitude: 1, longitude: 2 })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects out-of-range coordinates before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(HEIGHT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.geoidHeight({ latitude: 91, longitude: 0 })).rejects.toThrow(
      "latitude must be between -90 and 90 degrees"
    );
    await expect(client.gravityAnomaly({ latitude: 0, longitude: 181 })).rejects.toThrow(
      "longitude must be between -180 and 180 degrees"
    );
    await expect(client.gravityAnomaly({ latitude: Number.NaN, longitude: 0 })).rejects.toThrow(
      "latitude must be a finite number"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(HEIGHT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.geoidHeight({ latitude: 0, longitude: 0 })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("egm2008_geoid_height handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(HEIGHT_SAMPLE)]);
    const tool = createGeoidHeightTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({ latitude: -45, longitude: 45 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.height?.value).toBeCloseTo(45.881, 3);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/egm2008/geoid_height");
    expect(mock.calls[0]?.apiKey).toBe("k");
  });

  test("egm2008_gravity_anomaly handler returns the full anomaly payload", async () => {
    const mock = makeFetch([jsonResponse(ANOMALY_SAMPLE)]);
    const tool = createGravityAnomalyTool({ fetch: mock.fetch });
    const result = await tool.handler({ latitude: -45, longitude: 45 });

    expect(result.gravity_anomaly?.value).toBeCloseTo(27.9547, 3);
    expect(mock.calls.length).toBe(1);
  });

  test("coordinate schemas reject out-of-range and unknown properties", () => {
    expect(GeoidHeightInput.safeParse({ latitude: -91, longitude: 0 }).success).toBe(false);
    expect(GravityAnomalyInput.safeParse({ latitude: 0, longitude: 200 }).success).toBe(false);
    expect(GeoidHeightInput.safeParse({ latitude: 0, longitude: 0, extra: true }).success).toBe(false);
    expect(GravityAnomalyInput.safeParse({ latitude: "0", longitude: 0 }).success).toBe(false);
    expect(GeoidHeightInput.safeParse({ latitude: 10, longitude: 20 }).success).toBe(true);
  });
});
