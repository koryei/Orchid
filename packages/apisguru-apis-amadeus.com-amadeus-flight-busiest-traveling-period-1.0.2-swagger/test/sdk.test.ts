import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AirTrafficResponse,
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
    headers: { "Content-Type": "application/vnd.amadeus+json", ...headers },
  });
}

const sampleResponse: AirTrafficResponse = {
  data: [
    { analytics: { travelers: { score: 9 } }, period: "2017-05", type: "air-traffic" },
    { analytics: { travelers: { score: 8 } }, period: "2017-12", type: "air-traffic" },
  ],
  meta: {
    count: 2,
    links: {
      self: "https://test.api.amadeus.com/v1/travel/analytics/air-traffic/busiest-period?cityCode=MAD&direction=ARRIVING&period=2017",
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /travel/analytics/air-traffic/busiest-period",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAirTraffic hits the endpoint and forwards cityCode, period and direction", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.getAirTraffic({ cityCode: "MAD", period: 2017, direction: "ARRIVING" });
    expect(result).toEqual(sampleResponse);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/travel/analytics/air-traffic/busiest-period");
    expect(url.searchParams.get("cityCode")).toBe("MAD");
    expect(url.searchParams.get("period")).toBe("2017");
    expect(url.searchParams.get("direction")).toBe("ARRIVING");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.amadeus+json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getAirTraffic omits direction when not supplied and honours custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getAirTraffic({ cityCode: "bos", period: "2017" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/travel/analytics/air-traffic/busiest-period");
    expect(url.searchParams.get("cityCode")).toBe("bos");
    expect(url.searchParams.get("period")).toBe("2017");
    expect(url.searchParams.has("direction")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("rejects city codes, periods and directions that violate the OpenAPI contract", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new OrchidClient({ fetch });
    await expect(client.getAirTraffic({ cityCode: "Madrid", period: 2017 })).rejects.toThrow(
      "Invalid cityCode"
    );
    await expect(client.getAirTraffic({ cityCode: "MAD", period: "2017-01" })).rejects.toThrow(
      "Invalid period"
    );
    await expect(
      client.getAirTraffic({ cityCode: "MAD", period: 2017, direction: "SIDEWAYS" as "ARRIVING" })
    ).rejects.toThrow("Invalid direction");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [{ code: 429 }] }, 429, { "Retry-After": "0" }) : json(sampleResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAirTraffic({ cityCode: "MAD", period: 2017 })).resolves.toEqual(sampleResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: 141, status: 503 }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAirTraffic({ cityCode: "MAD", period: 2017 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: 141, status: 503 }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: 477, status: 400 }] }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAirTraffic({ cityCode: "MAD", period: 2017 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAirTraffic({ cityCode: "MAD", period: 2017 })).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.getAirTraffic({ cityCode: "MAD", period: 2017 }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/travel/analytics/air-traffic/busiest-period")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(sampleResponse));
    const hostile = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    return expect(hostile.getAirTraffic({ cityCode: "MAD", period: 2017 })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /travel/analytics/air-traffic/busiest-period"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ cityCode: "Madrid", period: 2017 }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ cityCode: "MAD", period: "17" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ cityCode: "MAD", period: 2017, direction: "UP" }).success).toBe(
        false
      );
      expect(tool.inputSchema.safeParse({ cityCode: "MAD", period: 2017 }).success).toBe(true);
      expect(
        tool.inputSchema.safeParse({ cityCode: "MAD", period: "2017", direction: "DEPARTING" }).success
      ).toBe(true);
    }
  });

  test("get_air_traffic handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_air_traffic");
    if (!tool) {
      throw new Error("get_air_traffic tool missing");
    }
    const result = await tool.handler({ cityCode: "MAD", period: 2017, direction: "DEPARTING" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleResponse);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("direction")).toBe("DEPARTING");
    expect(url.searchParams.get("period")).toBe("2017");
  });

  test("get_air_traffic validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: 477, status: 400 }] }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_air_traffic", { cityCode: "", period: 2017 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_air_traffic", { cityCode: "MAD", period: 2017 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(sampleResponse)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe(
      "apisguru-apis-amadeus.com-amadeus-flight-busiest-traveling-period-1.0.2-swagger"
    );
  });
});
