import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

const UV_RESULT = {
  from_time: "2018-02-04T04:39:06Z",
  from_uv: 3.1,
  to_time: "2018-02-04T05:00:00Z",
  to_uv: 3.6,
};
const PROTECTION_RESULT = {
  ozone: 304.5,
  ozone_time: "2018-02-04T04:39:06Z",
  uv: 2.5,
  uv_max: 3.6,
  uv_max_time: "2018-02-04T12:00:00Z",
  uv_time: "2018-02-04T04:39:06Z",
};
const FORECAST = [
  { uv: 0.5, uv_time: "2018-02-04T04:00:00Z" },
  { uv: 1.2, uv_time: "2018-02-04T05:00:00Z" },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /forecast",
      "GET /protection",
      "GET /uv",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getUvIndex sends location query params and the access token header", async () => {
    const { fetch, calls } = mockFetch(() => json(UV_RESULT));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.getUvIndex({ lat: 78.67, lng: 115.67, alt: 1050 });
    expect(result).toEqual(UV_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.openuv.io");
    expect(url.pathname).toBe("/api/v1/uv");
    expect(url.searchParams.get("lat")).toBe("78.67");
    expect(url.searchParams.get("lng")).toBe("115.67");
    expect(url.searchParams.get("alt")).toBe("1050");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("x-access-token")).toBe("client-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getForecast forwards dt and a per-call API key override", async () => {
    const { fetch, calls } = mockFetch(() => json(FORECAST));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/v1/" });
    const result = await client.getForecast({
      lat: -12.5,
      lng: 45,
      dt: "2018-02-04T04:39:06.467Z",
      ozone: 304.5,
      apiKey: "call-key",
    });
    expect(result).toEqual(FORECAST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/forecast");
    expect(url.searchParams.get("dt")).toBe("2018-02-04T04:39:06.467Z");
    expect(url.searchParams.get("ozone")).toBe("304.5");
    expect(url.searchParams.get("apiKey")).toBeNull();
    expect(calls[0]?.headers.get("x-access-token")).toBe("call-key");
  });

  test("getProtection sends from/to and returns the protection window", async () => {
    const { fetch, calls } = mockFetch(() => json(PROTECTION_RESULT));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    const result = await client.getProtection({ lat: 10, lng: 20, from: 2.5, to: 3.6 });
    expect(result).toEqual(PROTECTION_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/protection");
    expect(url.searchParams.get("from")).toBe("2.5");
    expect(url.searchParams.get("to")).toBe("3.6");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json(UV_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUvIndex({ lat: 1, lng: 2 })).resolves.toEqual(UV_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUvIndex({ lat: 1, lng: 2 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getForecast({ lat: 1, lng: 2 })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUvIndex({ lat: 1, lng: 2 })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(UV_RESULT));
    const client = new OrchidClient({ fetch, apiKey: "bad\r\nInjected: 1", maxRetries: 0 });
    await expect(client.getUvIndex({ lat: 1, lng: 2 })).rejects.toThrow("Invalid CRLF");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getUvIndex({ lat: 1, lng: 2 }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal attempts", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/uv")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => client.buildUrl("//evil.test/uv")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("/uv/../../admin")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("/uv\\..\\admin")).toThrow("Invalid endpoint path");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /forecast", "GET /protection", "GET /uv"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_uv_index handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(UV_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_uv_index");
    if (!tool) {
      throw new Error("get_uv_index tool missing");
    }
    const result = await tool.handler({ lat: 78.67, lng: 115.67 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(UV_RESULT));
  });

  test("get_protection validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_protection", { lat: 1, lng: 2, from: 2 });
    expect(invalid.isError).toBe(true);
    const outOfRange = await server.callTool("get_protection", { lat: 200, lng: 2, from: 1, to: 2 });
    expect(outOfRange.isError).toBe(true);
    const failure = await server.callTool("get_protection", { lat: 1, lng: 2, from: 1, to: 2 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_forecast handler returns the hourly forecast array", async () => {
    const { fetch } = mockFetch(() => json(FORECAST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_forecast", {
      lat: 1,
      lng: 2,
      dt: "2018-02-04T04:39:06Z",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual(FORECAST);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
