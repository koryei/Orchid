import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IpGeolocationClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  LookupInput,
  MCP_TOOLS,
  createIpGeolocationConfidenceTool,
  createIpGeolocationFullTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const FULL_SAMPLE = {
  ip: "193.114.112.122",
  network: "193.114.112.0/24",
  city: "Madrid",
  locality: "Madrid",
  subdivision: "Madrid",
  country: "Spain",
  countryCode: "ES",
  continent: "Europe",
  continentCode: "EU",
  postalCode: "28001",
  latitude: 40.4168,
  longitude: -3.7038,
  asn: "AS3352",
  asName: "Telefonica",
  asOrganization: "Telefonica de Espana",
  isEU: true,
  isAnycast: false,
  localityLanguageRequested: "en",
  localityLanguageUsed: "en",
  confidence: 7,
  hazardReport: { isHostingAsn: false, isKnownAbuser: false, isProxy: false, isTor: false, isTorExit: false },
  localityInfo: {
    administrative: [{ name: "Spain", isoCode: "ES", adminLevel: 2, order: 1 }],
    informative: [{ name: "Madrid", description: "capital of Spain", order: 5 }],
  },
};

const CONFIDENCE_SAMPLE = {
  ip: "193.114.112.122",
  network: "193.114.112.0/24",
  city: "Madrid",
  country: "Spain",
  countryCode: "ES",
  latitude: 40.4168,
  longitude: -3.7038,
  confidence: 5,
  confidenceArea: {
    radiusKm: 12,
    coordinates: [
      { latitude: 40.4, longitude: -3.7 },
      { latitude: 40.43, longitude: -3.71 },
    ],
  },
  localityInfo: { informative: [{ name: "Madrid", order: 5 }] },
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
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers both OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /data/ip-geolocation-full");
    expect(keys).toContain("GET /data/ip-geolocation-with-confidence");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers both OpenAPI operations with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(2);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain("GET /data/ip-geolocation-full");
    expect(keys).toContain("GET /data/ip-geolocation-with-confidence");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(findTool("ip_geolocation_full")?.path).toBe("/data/ip-geolocation-full");
    expect(findTool("ip_geolocation_confidence")?.path).toBe("/data/ip-geolocation-with-confidence");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("IpGeolocationClient", () => {
  test("ipGeolocationFull sends ip, localityLanguage and key as query parameters", async () => {
    const mock = makeFetch([jsonResponse(FULL_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.ipGeolocationFull({
      ip: "193.114.112.122",
      localityLanguage: "en",
      key: "test-key",
    });

    expect(result.countryCode).toBe("ES");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.bigdatacloud.net");
    expect(url.pathname).toBe("/data/ip-geolocation-full");
    expect(url.searchParams.get("ip")).toBe("193.114.112.122");
    expect(url.searchParams.get("localityLanguage")).toBe("en");
    expect(url.searchParams.get("key")).toBe("test-key");
  });

  test("ipGeolocationWithConfidence parses the confidence area payload", async () => {
    const mock = makeFetch([jsonResponse(CONFIDENCE_SAMPLE)]);
    const client = new IpGeolocationClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.ipGeolocationWithConfidence({ ip: "8.8.8.8" });

    expect(result.confidence).toBe(5);
    expect(result.confidenceArea?.radiusKm).toBe(12);
    expect(result.confidenceArea?.coordinates?.length).toBe(2);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/data/ip-geolocation-with-confidence");
    expect(url.searchParams.get("ip")).toBe("8.8.8.8");
    expect(url.searchParams.has("key")).toBe(false);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(FULL_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.ipGeolocationFull({ ip: "1.1.1.1" });

    expect(result.city).toBe("Madrid");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(CONFIDENCE_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.ipGeolocationWithConfidence({});

    expect(result.country).toBe("Spain");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 response without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.ipGeolocationFull({ ip: "nope" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.ipGeolocationWithConfidence({})).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a CRLF header injection before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(FULL_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "abc\r\nInjected: 1" } });

    await expect(client.ipGeolocationFull({})).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("ip_geolocation_full handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(FULL_SAMPLE)]);
    const tool = createIpGeolocationFullTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ip: "8.8.8.8", localityLanguage: "es" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.asOrganization).toBe("Telefonica de Espana");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("ip")).toBe("8.8.8.8");
    expect(url.searchParams.get("localityLanguage")).toBe("es");
  });

  test("ip_geolocation_confidence handler returns the confidence area", async () => {
    const mock = makeFetch([jsonResponse(CONFIDENCE_SAMPLE)]);
    const tool = createIpGeolocationConfidenceTool({ fetch: mock.fetch });
    const result = await tool.handler({ ip: "193.114.112.122" });

    expect(result.city).toBe("Madrid");
    expect(result.confidenceArea?.coordinates?.[0]?.latitude).toBe(40.4);
  });

  test("LookupInput rejects an empty ip string", () => {
    expect(LookupInput.safeParse({ ip: "" }).success).toBe(false);
  });

  test("LookupInput rejects unknown properties", () => {
    expect(LookupInput.safeParse({ ip: "8.8.8.8", unexpected: true }).success).toBe(false);
  });
});
