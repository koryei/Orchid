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

const sampleProxy = {
  accessType: "Elite",
  address: "86.125.112.230",
  isSsl: true,
  isp: { id: 10232, name: "Comcast" },
  lastTested: "2023-04-23T08:56:13Z",
  location: {
    accuracyRadius: 1,
    cityName: "Timișoara",
    continent: { code: "EU", name: "Europe" },
    country: { code: "RO", name: "Romania" },
    latitude: 45.7537,
    longitude: 21.7537,
    postalCode: "300011",
    subdivisions: [{ code: "TM", name: "Timis" }],
    timezone: "Europe/Bucharest",
  },
  port: 30897,
  protocol: "Socks4",
  timings: { connectTime: 0.506, firstByteTime: 0.607, responseTime: 1.092 },
  uptime: 0.88,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /proxy"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getProxy decodes a proxy payload and hits /proxy", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleProxy));
    const client = new OrchidClient({ fetch });
    const proxy = await client.getProxy();
    expect(proxy).toEqual(sampleProxy);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.proxykingdom.com/proxy");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect((calls[0]?.headers.get("correlation_id") ?? "").length).toBeGreaterThan(0);
  });

  test("getProxy forwards filters and the token as query params", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleProxy));
    const client = createClient({ fetch, token: "client-token", correlationId: "corr-1" });
    await client.getProxy({ country: "RO", continent: "EU", protocol: "Socks4" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/proxy");
    expect(url.searchParams.get("Token")).toBe("client-token");
    expect(url.searchParams.get("Country")).toBe("RO");
    expect(url.searchParams.get("Continent")).toBe("EU");
    expect(url.searchParams.get("Protocol")).toBe("Socks4");
    expect(calls[0]?.headers.get("correlation_id")).toBe("corr-1");
  });

  test("getProxy honours per-call token and correlation id overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleProxy));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getProxy({ token: "call-token", port: "8080" }, { correlationId: "call-corr" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/proxy");
    expect(url.searchParams.get("Token")).toBe("call-token");
    expect(url.searchParams.get("Port")).toBe("8080");
    expect(calls[0]?.headers.get("correlation_id")).toBe("call-corr");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "limit" }, 429, { "Retry-After": "0" }) : json(sampleProxy)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProxy()).resolves.toEqual(sampleProxy);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProxy().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad filter" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getProxy()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getProxy()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getProxy({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/proxy")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["GET /proxy"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_proxy handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleProxy));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_proxy");
    if (!tool) {
      throw new Error("get_proxy tool missing");
    }
    const result = await tool.handler({ country: "RO" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleProxy));
  });

  test("get_proxy handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "limit" }, 429));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_proxy", { port: 8080 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_proxy", { country: "RO" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(sampleProxy)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
