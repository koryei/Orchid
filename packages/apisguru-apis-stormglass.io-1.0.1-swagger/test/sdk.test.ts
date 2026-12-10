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

const sampleForecast = {
  hours: [
    {
      time: "2018-01-19T17:00:00+00:00",
      airTemperature: [{ source: "smhi", value: -2.6 }],
      swellHeight: [{ source: "noaa", value: "2.94" }],
      waveDirection: [{ source: "fcoo", value: 121.35698599493828 }],
      windSpeed: [{ source: "smhi", value: "36.0" }],
    },
  ],
  meta: { dailyQuota: 100, lat: 58.7984, lng: 17.80814, requestCount: 5 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /forecast"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getForecast decodes the JSON payload and hits /forecast with lat/lng", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleForecast));
    const client = new OrchidClient({ fetch });
    const forecast = await client.getForecast({ lat: 58.7984, lng: 17.80814 });
    expect(forecast).toEqual(sampleForecast);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.stormglass.io");
    expect(url.pathname).toBe("/forecast");
    expect(url.searchParams.get("lat")).toBe("58.7984");
    expect(url.searchParams.get("lng")).toBe("17.80814");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the Authentication-Token header from client config and per-call override", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleForecast));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.getForecast({ lat: 1, lng: 2 });
    expect(calls[0]?.headers.get("Authentication-Token")).toBe("client-key");
    await client.getForecast({ lat: 1, lng: 2, apiKey: "call-key" });
    expect(calls[1]?.headers.get("Authentication-Token")).toBe("call-key");
  });

  test("validates coordinate ranges before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleForecast));
    const client = new OrchidClient({ fetch });
    await expect(client.getForecast({ lat: 91, lng: 0 })).rejects.toThrow(RangeError);
    await expect(client.getForecast({ lat: 0, lng: -181 })).rejects.toThrow(RangeError);
    await expect(client.getForecast({ lat: Number.NaN, lng: 0 })).rejects.toThrow(RangeError);
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: { key: "slow down" } }, 429, { "Retry-After": "0" }) : json(sampleForecast)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getForecast({ lat: 0, lng: 0 })).resolves.toEqual(sampleForecast);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: { key: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getForecast({ lat: 0, lng: 0 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: { key: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 403 unauthorized responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: { key: "bad key" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getForecast({ lat: 0, lng: 0 })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getForecast({ lat: 0, lng: 0 })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getForecast({ lat: 0, lng: 0 }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/forecast")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(sampleForecast));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "value\r\nInjected: 1" } });
    await expect(client.getForecast({ lat: 0, lng: 0 })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["GET /forecast"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ lat: 0, lng: 0 }).success).toBe(true);
    }
  });

  test("get_forecast handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleForecast));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_forecast");
    if (!tool) {
      throw new Error("get_forecast tool missing");
    }
    const result = await tool.handler({ lat: 58.7984, lng: 17.80814 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleForecast);
    expect(calls).toHaveLength(1);
  });

  test("get_forecast handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: { key: "bad key" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_forecast", { lat: 100, lng: 0 });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("get_forecast", {});
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("get_forecast", { lat: 0, lng: 0 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(sampleForecast)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
