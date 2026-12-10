import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MetricNamespacesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MetricNamespaceCollection,
} from "../src/client";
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const RESOURCE_URI =
  "/subscriptions/11111111-2222-3333-4444-555555555555/resourceGroups/rg1/providers/Microsoft.DocumentDB/databaseAccounts/docdb1";

const COLLECTION: MetricNamespaceCollection = {
  value: [
    {
      id: `${RESOURCE_URI}/providers/microsoft.insights/metricNamespaces/Microsoft.DocumentDB-databaseAccounts`,
      name: "Microsoft.DocumentDB-databaseAccounts",
      properties: { metricNamespaceName: "Microsoft.DocumentDB/databaseAccounts" },
      type: "Microsoft.Insights/metricNamespaces",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /{resourceUri}/providers/microsoft.insights/metricNamespaces",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MetricNamespacesClient", () => {
  test("listMetricNamespaces targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new MetricNamespacesClient({ fetch, token: "secret-token" });
    const result = await client.listMetricNamespaces(RESOURCE_URI);
    expect(result).toEqual(COLLECTION);
    const call = calls[0];
    const url = new URL(call?.url ?? "");
    expect(call?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${RESOURCE_URI}/providers/microsoft.insights/metricNamespaces`);
    expect(url.searchParams.get("api-version")).toBe("2017-12-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("forwards the optional startTime query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listMetricNamespaces(RESOURCE_URI, { startTime: "2018-08-31T15:53:00Z" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("startTime")).toBe("2018-08-31T15:53:00Z");
    expect(url.searchParams.get("api-version")).toBe("2017-12-01-preview");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COLLECTION)
    );
    const client = new MetricNamespacesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listMetricNamespaces(RESOURCE_URI)).resolves.toEqual(COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when 503 persists", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new MetricNamespacesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listMetricNamespaces(RESOURCE_URI).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new MetricNamespacesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listMetricNamespaces("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new MetricNamespacesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listMetricNamespaces(RESOURCE_URI)).rejects.toThrow("Malformed JSON response");

    expect(() => new MetricNamespacesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ resourceUri: "" }).success).toBe(false);
    }
  });

  test("metric_namespaces_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new MetricNamespacesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "metric_namespaces_list");
    if (!tool) {
      throw new Error("metric_namespaces_list tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
  });

  test("callTool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new MetricNamespacesClient({ fetch }));
    const invalid = await server.callTool("metric_namespaces_list", { resourceUri: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("metric_namespaces_list", { resourceUri: RESOURCE_URI });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });

  test("unknown tools fail cleanly", async () => {
    const server = createMcpServer(new MetricNamespacesClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
