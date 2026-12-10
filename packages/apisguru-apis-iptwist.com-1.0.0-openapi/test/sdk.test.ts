import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IptwistClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { GeolocateIpInput, MCP_TOOLS, createGeolocateIpTool, findTool } from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SAMPLE = {
  ip: "195.154.25.40",
  city: "Paris",
  state: "Île-de-France",
  zip: "75008",
  country: "France",
  country_code: "FR",
  latitude: 48.8323,
  longitude: 2.4075,
  timezone: "Europe/Paris",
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === "/");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("geolocate_ip")?.path).toBe("/");
  });

  test("index re-exports the public surface", () => {
    expect(index.SDK_ENDPOINTS.length).toBe(1);
    expect(index.MCP_TOOLS.length).toBe(1);
    expect(typeof index.createClient).toBe("function");
    expect(index.IptwistClient).toBeDefined();
  });
});

describe("IptwistClient", () => {
  test("posts the ip payload with the token header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.geolocateIp({ ip: "195.154.25.40" });

    expect(result.city).toBe("Paris");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://iptwist.com");
    expect(url.pathname).toBe("/");
    expect(call?.headers.get("X-IPTWIST-TOKEN")).toBe("secret-key");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ ip: "195.154.25.40" });
  });

  test("parses the full geolocation payload against a custom base url", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new IptwistClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/api",
      apiKey: "k",
    });
    const result = await client.geolocateIp({});

    expect(result.country_code).toBe("FR");
    expect(result.timezone).toBe("Europe/Paris");
    expect(result.latitude).toBeCloseTo(48.8323, 4);
    expect(result.zip).toBe("75008");
    expect(mock.calls[0]?.url).toBe("https://example.test/api/");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({});
  });

  test("accepts a per-call api key override", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.geolocateIp({ ip: "8.8.8.8" }, "override-key");

    expect(mock.calls[0]?.headers.get("X-IPTWIST-TOKEN")).toBe("override-key");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });
    const result = await client.geolocateIp({ ip: "1.1.1.1" });

    expect(result.city).toBe("Paris");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.geolocateIp({ ip: "1.1.1.1" });

    expect(result.ip).toBe("195.154.25.40");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid auth" }, 401)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    await expect(client.geolocateIp({ ip: "1.1.1.1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 403 quota response", async () => {
    const mock = makeFetch([jsonResponse({ error: "quota" }, 403)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    try {
      await client.geolocateIp({ ip: "1.1.1.1" });
      throw new Error("expected failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(403);
    }
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    await expect(client.geolocateIp({ ip: "1.1.1.1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.geolocateIp({ ip: "1.1.1.1" })).rejects.toThrow("apiKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in a configured header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({
      fetch: mock.fetch,
      apiKey: "k",
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });

    await expect(client.geolocateIp({ ip: "1.1.1.1" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseUrl: "ftp://files.test" });

    await expect(client.geolocateIp({ ip: "1.1.1.1" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("geolocate_ip handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGeolocateIpTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({ ip: "8.8.8.8" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.country).toBe("France");
    expect(mock.calls.length).toBe(1);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ ip: "8.8.8.8" });
  });

  test("geolocate_ip handler passes an api key from the input", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGeolocateIpTool({ fetch: mock.fetch });
    await tool.handler({ ip: "1.1.1.1", apiKey: "tool-key" });

    expect(mock.calls[0]?.headers.get("X-IPTWIST-TOKEN")).toBe("tool-key");
  });

  test("geolocate_ip schema rejects an empty ip", () => {
    expect(GeolocateIpInput.safeParse({ ip: "" }).success).toBe(false);
  });

  test("geolocate_ip schema rejects unknown properties", () => {
    expect(GeolocateIpInput.safeParse({ ip: "1.1.1.1", unexpected: true }).success).toBe(false);
  });
});
