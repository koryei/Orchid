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
      name: { value: "CpuTime", localizedValue: "CPU Time" },
      namespace: "Microsoft.Web/sites",
      unit: "Seconds",
      primaryAggregationType: "Total",
      supportedAggregationTypes: ["None", "Average", "Minimum", "Maximum", "Total", "Count"],
      metricAvailabilities: [{ timeGrain: "PT1M", retention: "P93D" }],
      dimensions: [{ value: "Instance", localizedValue: "Instance" }],
      isDimensionRequired: false,
      resourceId: RESOURCE_URI,
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers the metricDefinitions OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /{resourceUri}/providers/microsoft.insights/metricDefinitions",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("MetricDefinitions_List");
  });
});

describe("MetricDefinitionsClient", () => {
  test("list targets the management host with api-version, auth and JSON decoding", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new MetricDefinitionsClient({ fetch, token: "secret-token" });
    const result = await client.list({ resourceUri: RESOURCE_URI });
    expect(result).toEqual(COLLECTION);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${RESOURCE_URI}/providers/microsoft.insights/metricDefinitions`);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("list forwards metricnamespace when supplied and omits it otherwise", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.list({ resourceUri: RESOURCE_URI, metricNamespace: "Microsoft.Web/sites" });
    await client.list({ resourceUri: RESOURCE_URI });
    const withNamespace = new URL(calls[0]?.url ?? "");
    expect(withNamespace.searchParams.get("metricnamespace")).toBe("Microsoft.Web/sites");
    const withoutNamespace = new URL(calls[1]?.url ?? "");
    expect(withoutNamespace.searchParams.has("metricnamespace")).toBe(false);
  });

  test("retries 429 honouring Retry-After then surfaces ApiError for a persistent 503", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COLLECTION)
    );
    const client = new MetricDefinitionsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list({ resourceUri: RESOURCE_URI })).resolves.toEqual(COLLECTION);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const failing = new MetricDefinitionsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.list({ resourceUri: RESOURCE_URI }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, unsupported protocols and malformed JSON", async () => {
    const traversal = new MetricDefinitionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.list({ resourceUri: "/subscriptions/../secrets" })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    expect(() => new MetricDefinitionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const malformed = new MetricDefinitionsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.list({ resourceUri: RESOURCE_URI })).rejects.toThrow("Malformed JSON response");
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

  test("metricdefinitions_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new MetricDefinitionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "metricdefinitions_list");
    if (!tool) {
      throw new Error("metricdefinitions_list tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI, metricNamespace: "Microsoft.Web/sites" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
  });

  test("callTool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new MetricDefinitionsClient({ fetch }));
    const invalid = await server.callTool("metricdefinitions_list", { resourceUri: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("metricdefinitions_list", { resourceUri: RESOURCE_URI });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
