import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { AtmosphereApiError, AtmosphereClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): AtmosphereClient {
  return new AtmosphereClient({
    baseUrl: "https://atmosphere.amentum.io",
    apiKey: "test-key",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const position = {
  year: 2020,
  month: 5,
  day: 21,
  altitude: 300,
  geodetic_latitude: 42,
  geodetic_longitude: 42,
  utc: 2,
};

describe("AtmosphereClient", () => {
  test("getJb2008 issues an API-Key authenticated GET with query parameters", async () => {
    const payload = { total_mass_density: { units: "kg/m3", value: 5.2e-12 } };
    const { fetch, calls } = mockTransport(() => jsonResponse(200, payload));
    const client = makeClient(fetch);
    const result = await client.getJb2008(position);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("API-Key")).toBe("test-key");
    const url = new URL(String(calls[0]?.url));
    expect(url.origin + url.pathname).toBe("https://atmosphere.amentum.io/jb2008");
    expect(url.searchParams.get("year")).toBe("2020");
    expect(url.searchParams.get("geodetic_latitude")).toBe("42");
    expect(url.searchParams.get("utc")).toBe("2");
  });

  test("getNrlmsise00 forwards optional solar indices and returns the composition", async () => {
    const payload = { O_density: { units: "/m3", value: 160525593870336 }, ap: { value: 3 } };
    const { fetch, calls } = mockTransport(() => jsonResponse(200, payload));
    const client = makeClient(fetch);
    const result = await client.getNrlmsise00({ ...position, f107: 120, f107a: 118, ap: 30 });
    expect(result).toEqual(payload);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/nrlmsise00");
    expect(url.searchParams.get("f107")).toBe("120");
    expect(url.searchParams.get("f107a")).toBe("118");
    expect(url.searchParams.get("ap")).toBe("30");
  });

  test("getNrlmsise00 omits undefined optional indices", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.getNrlmsise00(position);
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.has("f107")).toBe(false);
    expect(url.searchParams.has("ap")).toBe(false);
  });

  test("getWamIpe requests the forecast endpoint with hour and minute", async () => {
    const payload = { temp_neutral: { units: "K", value: 296.2078 }, point: { altitude: 327.6, latitude: 30, longitude: 348 } };
    const { fetch, calls } = mockTransport(() => jsonResponse(200, payload));
    const client = makeClient(fetch);
    const result = await client.getWamIpe({
      latitude: 21,
      longitude: -12,
      altitude: 300,
      year: 2022,
      month: 5,
      day: 23,
      hour: 15,
      minute: 10,
    });
    expect(result).toEqual(payload);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/wam-ipe");
    expect(url.searchParams.get("hour")).toBe("15");
    expect(url.searchParams.get("minute")).toBe("10");
    expect(url.searchParams.get("longitude")).toBe("-12");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { detail: "unavailable" }) : jsonResponse(200, { total_mass_density: { value: 1 } })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.getJb2008(position);
    expect(result).toEqual({ total_mass_density: { value: 1 } });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { detail: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { exospheric_temp: { units: "K", value: 666.5 } })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.getJb2008(position);
    expect(result.exospheric_temp?.value).toBe(666.5);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an AtmosphereApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(422, { detail: "missing API key" }));
    const client = makeClient(fetch);
    const caught = await client.getWamIpe({
      latitude: 0,
      longitude: 0,
      altitude: 300,
      year: 2022,
      month: 5,
      day: 23,
      hour: 15,
      minute: 10,
    }).catch((err: unknown) => err);
    expect(caught instanceof AtmosphereApiError).toBe(true);
    const apiError = caught as AtmosphereApiError;
    expect(apiError.status).toBe(422);
    expect((apiError.body as { detail: string }).detail).toBe("missing API key");
  });

  test("resolves the API key lazily through getApiKey", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new AtmosphereClient({
      fetch,
      maxRetries: 0,
      getApiKey: () => {
        counter += 1;
        return `key-${counter}`;
      },
    });
    await client.getJb2008(position);
    await client.getJb2008(position);
    expect(calls[0]?.headers.get("API-Key")).toBe("key-1");
    expect(calls[1]?.headers.get("API-Key")).toBe("key-2");
  });

  test("aborts a request that exceeds the timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal) {
          signal.addEventListener("abort", () => reject(new Error("aborted")));
        }
      })) as typeof globalThis.fetch;
    const client = new AtmosphereClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });
    const caught = await client.getJb2008(position).catch((err: unknown) => err);
    expect(caught instanceof Error).toBe(true);
  });
});

describe("buildUrl", () => {
  test("appends query parameters and skips undefined values", () => {
    const url = buildUrl("https://atmosphere.amentum.io", "/jb2008", undefined, { year: 2020, ap: undefined });
    expect(url).toBe("https://atmosphere.amentum.io/jb2008?year=2020");
  });

  test("encodes path parameters", () => {
    const url = buildUrl("https://atmosphere.amentum.io", "/models/{model}", { model: "jb 2008" });
    expect(url).toBe("https://atmosphere.amentum.io/models/jb%202008");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://atmosphere.amentum.io", "/models/{model}", { model: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/jb2008")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://atmosphere.amentum.io", "/models/{model}")).toThrow(
      "Missing required path parameter: model"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://atmosphere.amentum.io", "/jb2008", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_jb2008_density handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { total_mass_density: { value: 4.7e-12 } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_jb2008_density", position, client);
    expect(result).toEqual({ total_mass_density: { value: 4.7e-12 } });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/jb2008");
    expect(url.searchParams.get("altitude")).toBe("300");
  });

  test("get_nrlmsise00_composition handler forwards optional indices", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ap: { value: 30 } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_nrlmsise00_composition", { ...position, ap: 30, f107: 120 }, client);
    expect(result).toEqual({ ap: { value: 30 } });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/nrlmsise00");
    expect(url.searchParams.get("ap")).toBe("30");
  });

  test("get_wam_ipe_forecast handler reaches the forecast endpoint", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { temp_neutral: { value: 296.2 } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "get_wam_ipe_forecast",
      { latitude: 21, longitude: -12, altitude: 300, year: 2022, month: 5, day: 23, hour: 15, minute: 10 },
      client
    );
    expect(result).toEqual({ temp_neutral: { value: 296.2 } });
    expect(new URL(String(calls[0]?.url)).pathname).toBe("/wam-ipe");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_jb2008_density");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...position, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse(position).success).toBe(true);
  });

  test("rejects out-of-range coordinates", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_jb2008_density");
    expect(tool?.inputSchema.safeParse({ ...position, geodetic_latitude: 120 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...position, month: 13 }).success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(ep.method).toBe("GET");
    }
  });

  test("covers every documented atmosphere model path", () => {
    const paths = SDK_ENDPOINTS.map((ep) => ep.path);
    expect(paths).toContain("/jb2008");
    expect(paths).toContain("/nrlmsise00");
    expect(paths).toContain("/wam-ipe");
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-amentum.space-atmosphere-1.1.1-openapi", "test"))).toBe(true);
  });
});
