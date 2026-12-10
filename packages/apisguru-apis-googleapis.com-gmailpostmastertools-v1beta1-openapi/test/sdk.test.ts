import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ListDomainsResponse,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1beta1/domains",
      "GET /v1beta1/{name}",
      "GET /v1beta1/{parent}/trafficStats",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listDomains decodes the response and forwards paging params", async () => {
    const payload: ListDomainsResponse = {
      domains: [{ name: "domains/mymail.mydomain.com", permission: "OWNER" }],
      nextPageToken: "t1",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listDomains({ pageSize: 5, pageToken: "prev" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://gmailpostmastertools.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/domains");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("prev");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTrafficStats interpolates the resource name and sends the bearer token", async () => {
    const stats = { name: "domains/example.com/trafficStats/20160807", dkimSuccessRatio: 0.99 };
    const { fetch, calls } = mockFetch(() => json(stats));
    const client = createClient({ fetch, accessToken: "token-123", apiKey: "key-456" });
    const result = await client.getTrafficStats("domains/example.com/trafficStats/20160807");
    expect(result).toEqual(stats);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/domains/example.com/trafficStats/20160807");
    expect(url.searchParams.get("key")).toBe("key-456");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("rejects path traversal in resource names", () => {
    const client = new OrchidClient();
    expect(() => client.getTrafficStats("domains/../secrets")).toThrow("Illegal path segment");
    expect(() => client.listTrafficStats("")).toThrow("Resource name must not be empty");
  });

  test("listTrafficStats flattens start and end dates into query params", async () => {
    const payload = { trafficStats: [{ name: "domains/example.com/trafficStats/20160807" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.listTrafficStats("domains/example.com", {
      startDate: { day: 1, month: 8, year: 2016 },
      endDate: { year: 2016 },
      pageSize: 10,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1beta1/domains/example.com/trafficStats");
    expect(url.searchParams.get("startDate.day")).toBe("1");
    expect(url.searchParams.get("startDate.month")).toBe("8");
    expect(url.searchParams.get("startDate.year")).toBe("2016");
    expect(url.searchParams.get("endDate.year")).toBe("2016");
    expect(url.searchParams.get("endDate.day")).toBeNull();
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ domains: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDomains()).resolves.toEqual({ domains: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDomains().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTrafficStats("domains/example.com")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listDomains()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(client.listDomains()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listDomains({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/domains")).toThrow("Unsupported protocol");
  });

  test("empty 200 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.listDomains()).resolves.toBeUndefined();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /v1beta1/domains", "GET /v1beta1/{name}", "GET /v1beta1/{parent}/trafficStats"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_domains handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ domains: [{ name: "domains/example.com" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_domains");
    if (!tool) {
      throw new Error("list_domains tool missing");
    }
    const result = await tool.handler({ pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"domains\":[{\"name\":\"domains/example.com\"}]}");
  });

  test("get_traffic_stats validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_traffic_stats", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_traffic_stats", { name: "domains/example.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("list_traffic_stats forwards nested date filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ trafficStats: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_traffic_stats", {
      parent: "domains/example.com",
      startDate: { day: 2, month: 3, year: 2020 },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/domains/example.com/trafficStats");
    expect(url.searchParams.get("startDate.day")).toBe("2");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
