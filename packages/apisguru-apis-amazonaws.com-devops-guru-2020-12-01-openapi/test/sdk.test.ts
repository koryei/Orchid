import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DevOpsGuruClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MCP_SERVER } from "../src/index";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const insightId = "I-1234567890";
const anomalyId = "A-1~2.3";
const channelId = "00000000-0000-0000-0000-000000000000";
const pageToken = "11111111-2222-3333-4444-555555555555";
const health = {
  OpenReactiveInsights: 1,
  OpenProactiveInsights: 2,
  MetricsAnalyzed: 3,
  ResourceHours: 4,
};

describe("SDK endpoint manifest", () => {
  test("lists every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(31);
    expect(keys).toContain("PUT /channels");
    expect(keys).toContain("POST /channels");
    expect(keys).toContain("GET /insights/{Id}");
    expect(keys).toContain("DELETE /channels/{Id}");
    expect(keys).toContain("GET /accounts/health/resource-collection/{ResourceCollectionType}");
    expect(keys).toContain("PUT /resource-collections");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DevOpsGuruClient", () => {
  test("GET /accounts/health targets the regional endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(health));
    const client = new DevOpsGuruClient({ fetch });
    const result = await client.describeAccountHealth();
    expect(result).toEqual(health);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://devops-guru.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/accounts/health");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("POST /insights/search sends the JSON body with Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ ProactiveInsights: [] }));
    const client = createClient({ fetch, region: "eu-west-1" });
    await client.searchInsights({
      body: { StartTimeRange: { FromTime: "2024-01-01T00:00:00Z" }, Type: "PROACTIVE" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://devops-guru.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/insights/search");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      StartTimeRange: { FromTime: "2024-01-01T00:00:00Z" },
      Type: "PROACTIVE",
    });
  });

  test("query parameters are serialized into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResourceCollection: {} }));
    const client = new DevOpsGuruClient({ fetch });
    await client.getResourceCollection("AWS_CLOUD_FORMATION", { query: { NextToken: pageToken } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/resource-collections/AWS_CLOUD_FORMATION");
    expect(url.searchParams.get("NextToken")).toBe(pageToken);
  });

  test("path parameters are encoded (insight and channel IDs)", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DevOpsGuruClient({ fetch });
    await client.describeInsight(insightId);
    await client.removeNotificationChannel(channelId);
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.pathname).toBe(`/insights/${insightId}`);
    expect(second.pathname).toBe(`/channels/${channelId}`);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("array query parameters repeat the key", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DevOpsGuruClient({ fetch });
    await client.listEvents({ query: { MaxResults: 5, NextToken: ["a", "b"] } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/events");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.getAll("NextToken")).toEqual(["a", "b"]);
  });

  test("honours a custom baseUrl and rejects bad protocols or missing params", () => {
    const client = new DevOpsGuruClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/insights/{Id}", { Id: insightId });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api/insights/${insightId}`);
    expect(() => new DevOpsGuruClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl("/insights/{Missing}")).toThrow("Missing path parameter: Missing");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(health));
    const client = new DevOpsGuruClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.describeAccountHealth()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(health)
    );
    const client = new DevOpsGuruClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.describeAccountHealth()).resolves.toEqual(health);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new DevOpsGuruClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.describeAccountHealth().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 480));
    const client = new DevOpsGuruClient({ fetch, maxRetries: 3 });
    const error = await client.describeAnomaly(anomalyId).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(480);
    }
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DevOpsGuruClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.describeAccountHealth({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch(() => json(health));
    const tools = createMcpTools(new DevOpsGuruClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "describe_account_health");
    if (!tool) {
      throw new Error("MCP tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(health);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
  });

  test("handlers forward path, query and body parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Recommendations: [] }));
    const server = createMcpServer(new DevOpsGuruClient({ fetch }));
    const result = await server.callTool("list_recommendations", {
      NextToken: pageToken,
      InsightId: insightId,
      Locale: "EN_US",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/recommendations");
    expect(url.searchParams.get("NextToken")).toBe(pageToken);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      InsightId: insightId,
      Locale: "EN_US",
      NextToken: pageToken,
    });
    expect(calls[0]?.method).toBe("POST");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 429));
    const server = createMcpServer(new DevOpsGuruClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("describe_insight", { Id: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input")).toBe(true);
    const invalidEnum = await server.callTool("get_resource_collection", {
      ResourceCollectionType: "NOT_A_TYPE",
    });
    expect(invalidEnum.isError).toBe(true);
    const failure = await server.callTool("describe_insight", { Id: insightId });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("default server instance exposes the full catalogue and rejects unknown tools", async () => {
    expect(MCP_SERVER.listTools()).toHaveLength(MCP_TOOLS.length);
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
