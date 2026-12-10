import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MetricDefinitionsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MetricDefinitionCollection,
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
  "/subscriptions/11111111-2222-3333-4444-555555555555/resourceGroups/rg1/providers/Microsoft.Logic/workflows/flow1";

const COLLECTION: MetricDefinitionCollection = {
  value: [
    {
      id: `${RESOURCE_URI}/providers/microsoft.insights/metricdefinitions/RunsStarted`,
      name: { value: "RunsStarted", localizedValue: "Runs Started" },
      unit: "Count",
      primaryAggregationType: "Total",
      resourceId: RESOURCE_URI,
      metricAvailabilities: [{ retention: "P30D", timeGrain: "PT1M" }],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /{resourceUri}/providers/microsoft.insights/metricDefinitions",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MetricDefinitionsClient", () => {
  test("listMetricDefinitions targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new MetricDefinitionsClient({ fetch, token: "secret-token" });
    const result = await client.listMetricDefinitions(RESOURCE_URI);
    expect(result).toEqual(COLLECTION);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${RESOURCE_URI}/providers/microsoft.insights/metricDefinitions`);
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listMetricDefinitions forwards the $filter query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listMetricDefinitions(RESOURCE_URI, {
      filter: "name.value eq 'RunsStarted' or name.value eq 'RunsSucceeded'",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe(
      "name.value eq 'RunsStarted' or name.value eq 'RunsSucceeded'"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
  });

  test("omits $filter when it is not provided", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listMetricDefinitions(RESOURCE_URI);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$filter")).toBe(false);
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COLLECTION)
    );
    const client = new MetricDefinitionsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listMetricDefinitions(RESOURCE_URI)).resolves.toEqual(COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when 503 persists across retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new MetricDefinitionsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listMetricDefinitions(RESOURCE_URI).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new MetricDefinitionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listMetricDefinitions("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new MetricDefinitionsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listMetricDefinitions(RESOURCE_URI)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new MetricDefinitionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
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
    }
  });

  test("metric_definitions_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new MetricDefinitionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "metric_definitions_list");
    if (!tool) {
      throw new Error("metric_definitions_list tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "nope" }, 403));
    const server = createMcpServer(new MetricDefinitionsClient({ fetch }));

    const invalid = await server.callTool("metric_definitions_list", { resourceUri: "" });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("metric_definitions_list", { resourceUri: RESOURCE_URI });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and listTools exposes the catalogue", async () => {
    const server = createMcpServer(new MetricDefinitionsClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("metric_definitions_list");
  });
});
