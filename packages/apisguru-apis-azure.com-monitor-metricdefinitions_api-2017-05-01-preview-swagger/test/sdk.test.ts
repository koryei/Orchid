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
  "/subscriptions/07c0b09d-9f69-4e6e-8d05-f59f67299cb2/resourceGroups/Rac46PostSwapRG/providers/Microsoft.Web/sites/alertruleTest";

const COLLECTION: MetricDefinitionCollection = {
  value: [
    {
      id: `${RESOURCE_URI}/providers/microsoft.insights/metricdefinitions/CpuTime`,
      resourceId: RESOURCE_URI,
      name: { value: "CpuTime", localizedValue: "CPU Time" },
      unit: "Seconds",
      primaryAggregationType: "Total",
      isDimensionRequired: false,
      metricAvailabilities: [{ retention: "P30D", timeGrain: "PT1M" }],
      dimensions: [{ value: "Instance", localizedValue: "Instance" }],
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
    const result = await client.listMetricDefinitions({ resourceUri: RESOURCE_URI });

    expect(result).toEqual(COLLECTION);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${RESOURCE_URI}/providers/microsoft.insights/metricDefinitions`);
    expect(url.searchParams.get("api-version")).toBe("2017-05-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("forwards an explicit api-version override and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.listMetricDefinitions({ resourceUri: RESOURCE_URI, apiVersion: "2099-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
    expect(url.pathname.startsWith("//")).toBe(false);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COLLECTION)
    );
    const client = new MetricDefinitionsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listMetricDefinitions({ resourceUri: RESOURCE_URI })).resolves.toEqual(COLLECTION);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new MetricDefinitionsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listMetricDefinitions({ resourceUri: RESOURCE_URI })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, empty path params, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new MetricDefinitionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.listMetricDefinitions({ resourceUri: "/subscriptions/../secrets" })
    ).rejects.toThrow("Path traversal segment rejected");

    const empty = new MetricDefinitionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(empty.listMetricDefinitions({ resourceUri: "" })).rejects.toThrow(
      "Missing path parameter: resourceUri"
    );

    const malformed = new MetricDefinitionsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listMetricDefinitions({ resourceUri: RESOURCE_URI })).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new MetricDefinitionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection in the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new MetricDefinitionsClient({ fetch, token: "bad\r\nInjected: 1" });
    await expect(client.listMetricDefinitions({ resourceUri: RESOURCE_URI })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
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
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new MetricDefinitionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "metric_definitions_list");
    if (!tool) {
      throw new Error("metric_definitions_list tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new MetricDefinitionsClient({ fetch }));

    const invalid = await server.callTool("metric_definitions_list", { resourceUri: "" });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("metric_definitions_list", { resourceUri: RESOURCE_URI });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
