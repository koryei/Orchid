import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GmailPostmasterToolsClient,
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

const sampleDomains = {
  domains: [
    {
      name: "domains/example.com",
      createTime: "2020-01-02T03:04:05.000Z",
      permission: "OWNER",
    },
  ],
};

const sampleTrafficStats = {
  name: "domains/example.com/trafficStats/20160807",
  dkimSuccessRatio: 0.99,
  spfSuccessRatio: 0.98,
  domainReputation: "HIGH",
  deliveryErrors: [{ errorClass: "TEMPORARY_ERROR", errorRatio: 0.01, errorType: "RATE_LIMIT_EXCEEDED" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/domains",
      "GET /v1/{name}",
      "GET /v1/{parent}/trafficStats",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(
      true
    );
  });
});

describe("GmailPostmasterToolsClient", () => {
  test("listDomains hits /v1/domains with pagination query params", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDomains));
    const client = new GmailPostmasterToolsClient({ fetch });
    const response = await client.listDomains({ pageSize: 5, pageToken: "abc" });
    expect(response.domains?.[0]?.permission).toBe("OWNER");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://gmailpostmastertools.googleapis.com");
    expect(url.pathname).toBe("/v1/domains");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTrafficStats resolves a nested resource name into the {name} path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleTrafficStats));
    const client = createClient({ fetch });
    const stats = await client.getTrafficStats("domains/example.com/trafficStats/20160807");
    expect(stats.domainReputation).toBe("HIGH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/domains/example.com/trafficStats/20160807"
    );
  });

  test("listTrafficStats flattens startDate and endDate into dotted query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ trafficStats: [sampleTrafficStats] }));
    const client = new GmailPostmasterToolsClient({ fetch });
    const response = await client.listTrafficStats("domains/example.com", {
      startDate: { year: 2016, month: 8, day: 1 },
      endDate: { year: 2016, month: 8, day: 7 },
      pageSize: 20,
    });
    expect(response.trafficStats).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/domains/example.com/trafficStats");
    expect(url.searchParams.get("startDate.year")).toBe("2016");
    expect(url.searchParams.get("startDate.month")).toBe("8");
    expect(url.searchParams.get("startDate.day")).toBe("1");
    expect(url.searchParams.get("endDate.day")).toBe("7");
    expect(url.searchParams.get("pageSize")).toBe("20");
  });

  test("rejects traversal, missing params and unsupported protocols", async () => {
    const client = new GmailPostmasterToolsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getTrafficStats("domains/../../secret")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getTrafficStats("domains/")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
    expect(() => new GmailPostmasterToolsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/domains")).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleDomains)
    );
    const client = new GmailPostmasterToolsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const response = await client.listDomains();
    expect(response.domains).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "backend down" } }, 503));
    const client = new GmailPostmasterToolsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTrafficStats("domains/example.com").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "backend down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: { message: "missing" } }, 404));
    const client = new GmailPostmasterToolsClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.getTrafficStats("domains/example.com/trafficStats/1")).rejects.toThrow(
      "HTTP 404"
    );
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new GmailPostmasterToolsClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.listDomains()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers, aborts via caller signal and blocks CRLF injection", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new GmailPostmasterToolsClient({
      fetch: fetchImpl,
      headers: { Authorization: "Bearer test-token" },
      maxRetries: 0,
    });
    await expect(client.listDomains({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("Authorization")).toBe("Bearer test-token");

    const badHeader = new GmailPostmasterToolsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(badHeader.listDomains()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("list_domains handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleDomains));
    const tools = createMcpTools(new GmailPostmasterToolsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_domains");
    if (!tool) {
      throw new Error("list_domains tool missing");
    }
    const result = await tool.handler({ pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("domains/example.com");
  });

  test("get_traffic_stats validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new GmailPostmasterToolsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_traffic_stats", { name: "domains/../secret" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_traffic_stats", {
      name: "domains/example.com/trafficStats/20160807",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("list_traffic_stats succeeds and unknown tools return an error", async () => {
    const { fetch } = mockFetch(() => json({ trafficStats: [sampleTrafficStats] }));
    const server = createMcpServer(new GmailPostmasterToolsClient({ fetch }));
    const ok = await server.callTool("list_traffic_stats", {
      parent: "domains/example.com",
      startDate: { year: 2016 },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain("domains/example.com/trafficStats/20160807");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-gmailpostmastertools-v1-openapi");
  });
});
