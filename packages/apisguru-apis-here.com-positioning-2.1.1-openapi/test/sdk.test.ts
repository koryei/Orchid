import { describe, expect, test } from "bun:test";
import { ApiError, PositioningClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const sampleLocation = { location: { lat: 61.4706194, lng: 23.72265816, accuracy: 829, alt: 142, altAccuracy: 20 } };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /health",
      "POST /locate",
      "GET /version",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "getHealth",
      "postLocate",
      "getApiVersion",
    ]);
  });
});

describe("PositioningClient", () => {
  test("getHealth hits /health with json accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK" }));
    const client = new PositioningClient({ fetch });
    const health = await client.getHealth();
    expect(health.status).toBe("OK");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://positioning.hereapi.com/v2/health");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getApiVersion decodes the version payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ apiVersion: "2.0.3", serviceVersion: "2.0.20" }));
    const client = createClient({ fetch });
    const version = await client.getApiVersion();
    expect(version.apiVersion).toBe("2.0.3");
    expect(version.serviceVersion).toBe("2.0.20");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/version");
  });

  test("postLocate sends the measurements and maps every query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleLocation));
    const client = new PositioningClient({ fetch, apiKey: "test-key" });
    const result = await client.postLocate(
      { lte: [{ mcc: 262, mnc: 2, cid: 2898945 }], wlan: [{ mac: "F4-55-95-11-2C-C1" }] },
      {
        confidence: 90,
        fallback: ["area", "singleWifi"],
        desired: ["altitude"],
        required: ["altitude"],
        requestId: "req-1",
        correlationId: "4199533b-6290-41db-8d79-edf4f4019a74",
      }
    );
    expect(result.location.accuracy).toBe(829);
    const call = calls[0];
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v2/locate");
    expect(url.searchParams.get("apiKey")).toBe("test-key");
    expect(url.searchParams.get("confidence")).toBe("90");
    expect(url.searchParams.get("fallback")).toBe("area,singleWifi");
    expect(url.searchParams.get("desired")).toBe("altitude");
    expect(url.searchParams.get("required")).toBe("altitude");
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("X-Request-ID")).toBe("req-1");
    expect(call?.headers.get("X-Correlation-ID")).toBe("4199533b-6290-41db-8d79-edf4f4019a74");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      lte: [{ mcc: 262, mnc: 2, cid: 2898945 }],
      wlan: [{ mac: "F4-55-95-11-2C-C1" }],
    });
  });

  test("postLocate sends bearer tokens and content encoding headers", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleLocation));
    const client = new PositioningClient({ fetch, accessToken: "jwt-token" });
    await client.postLocate({ wlan: [{ mac: "8C:1A:BF:20:66:AD" }] }, { contentEncoding: "gzip" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(calls[0]?.headers.get("Content-Encoding")).toBe("gzip");
    expect(new URL(calls[0]?.url ?? "").searchParams.has("apiKey")).toBe(false);
  });

  test("postLocate rejects out-of-range confidence", async () => {
    const client = new PositioningClient({ fetch: mockFetch(() => json({})).fetch });
    const low = await client
      .postLocate({ wlan: [{ mac: "8C:1A:BF:20:66:AD" }] }, { confidence: 10 })
      .catch((err: unknown) => err);
    expect(low instanceof Error).toBe(true);
    if (low instanceof Error) {
      expect(low.message).toBe("confidence must be an integer between 50 and 99");
    }
  });

  test("custom baseUrl keeps the origin and prefix", () => {
    const client = new PositioningClient({ baseUrl: "https://az.positioning.hereapi.com/v2/" });
    expect(client.buildUrl("/health").toString()).toBe("https://az.positioning.hereapi.com/v2/health");
  });

  test("rejects unsupported protocols", () => {
    const client = new PositioningClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/health")).toThrow("Unsupported protocol");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: "OK" })
    );
    const client = new PositioningClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getHealth()).resolves.toEqual({ status: "OK" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "Service Unavailable" }, 503));
    const client = new PositioningClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getHealth().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "Service Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "Position not found" }, 404));
    const client = new PositioningClient({ fetch, maxRetries: 3 });
    await expect(client.postLocate({ wlan: [{ mac: "8C:1A:BF:20:66:AD" }] })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PositioningClient({ fetch, maxRetries: 0 });
    await expect(client.getHealth()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new PositioningClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getHealth({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new PositioningClient({
      fetch: mockFetch(() => json({ status: "OK" })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getHealth()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_health handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK" }));
    const tools = createMcpTools(new PositioningClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_health");
    if (!tool) {
      throw new Error("get_health tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"status\":\"OK\"}");
    expect(calls).toHaveLength(1);
  });

  test("locate validates input before touching the network", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleLocation));
    const server = createMcpServer(new PositioningClient({ fetch }));
    const empty = await server.callTool("locate", { body: {} });
    expect(empty.isError).toBe(true);
    const badMac = await server.callTool("locate", { body: { wlan: [{ mac: "not-a-mac" }] } });
    expect(badMac.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("locate executes the SDK call for a valid measurement body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleLocation));
    const server = createMcpServer(new PositioningClient({ fetch }));
    const result = await server.callTool("locate", {
      body: { gsm: [{ mcc: 262, mnc: 1, lac: 5126, cid: 16504 }] },
      confidence: 68,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").location.accuracy).toBe(829);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("confidence")).toBe("68");
  });

  test("locate reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "Unauthorized" }, 401));
    const server = createMcpServer(new PositioningClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("locate", { body: { wlan: [{ mac: "8C-1A-BF-20-66-AD" }] } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new PositioningClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-here.com-positioning-2.1.1-openapi");
    expect(server.version).toBe("2.1.1");
  });
});
