import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodeResourceUri,
  type FetchLike,
  type MetricsResponse,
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

const METRICS: MetricsResponse = {
  cost: 0,
  interval: "PT1M",
  timespan: "2017-08-10T21:44:34Z/2017-08-10T22:44:34Z",
  value: [
    {
      id: "/subscriptions/sub/providers/Microsoft.Insights/metrics/CpuTime",
      name: { localizedValue: "CPU Time", value: "CpuTime" },
      timeseries: [{ data: [{ timeStamp: "2017-08-10T21:44:00Z", total: 0 }], metadatavalues: [] }],
      type: "Microsoft.Insights/metrics",
      unit: "Seconds",
    },
  ],
};

const RESOURCE = "subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/acct";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual(["GET /{resourceUri}/providers/microsoft.insights/metrics"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Metrics_List");
  });
});

describe("OrchidClient", () => {
  test("metricsList hits the metrics path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS));
    const client = new OrchidClient({ fetch });
    const result = await client.metricsList({ resourceUri: RESOURCE });
    expect(result).toEqual(METRICS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/${RESOURCE}/providers/microsoft.insights/metrics`);
    expect(url.searchParams.get("api-version")).toBe("2017-05-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("metricsList forwards every optional query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS));
    const client = createClient({ fetch });
    await client.metricsList({
      resourceUri: RESOURCE,
      timespan: "2017-04-14T02:20:00Z/2017-04-14T04:20:00Z",
      interval: "PT1M",
      metric: "BlobCapacity",
      aggregation: "Average,count",
      top: 5,
      orderBy: "sum asc",
      filter: "BlobType eq '*'",
      resultType: "Metadata",
      apiVersion: "2017-05-01-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("timespan")).toBe("2017-04-14T02:20:00Z/2017-04-14T04:20:00Z");
    expect(url.searchParams.get("interval")).toBe("PT1M");
    expect(url.searchParams.get("metric")).toBe("BlobCapacity");
    expect(url.searchParams.get("aggregation")).toBe("Average,count");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("sum asc");
    expect(url.searchParams.get("$filter")).toBe("BlobType eq '*'");
    expect(url.searchParams.get("resultType")).toBe("Metadata");
  });

  test("metricsList rejects a non-integer top", async () => {
    const { fetch } = mockFetch(() => json(METRICS));
    const client = new OrchidClient({ fetch });
    await expect(client.metricsList({ resourceUri: RESOURCE, top: 1.5 })).rejects.toThrow(
      "top must be an integer"
    );
  });

  test("encodeResourceUri keeps slashes, encodes segments and blocks traversal", () => {
    expect(encodeResourceUri("/subscriptions/sub/resourceGroups/rg")).toBe(
      "subscriptions/sub/resourceGroups/rg"
    );
    expect(encodeResourceUri("subscriptions/sub with space")).toBe("subscriptions/sub%20with%20space");
    expect(() => encodeResourceUri("")).toThrow("Missing required path parameter");
    expect(() => encodeResourceUri("subscriptions/../secrets")).toThrow("Invalid segment");
    expect(() => encodeResourceUri("https://evil.test/x")).toThrow("must be a relative resource path");
    expect(() => encodeResourceUri("subscriptions/a\r\nX-Injected: 1")).toThrow("control character");
  });

  test("sends the bearer token and sanitizes CRLF header values", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.metricsList({ resourceUri: RESOURCE });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");

    const evil = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(evil.metricsList({ resourceUri: RESOURCE })).rejects.toThrow("CRLF");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(METRICS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.metricsList({ resourceUri: RESOURCE })).resolves.toEqual(METRICS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.metricsList({ resourceUri: RESOURCE }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.metricsList({ resourceUri: RESOURCE })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.metricsList({ resourceUri: RESOURCE })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and cross-origin bases", () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/x/providers/microsoft.insights/metrics")).toThrow("Unsupported protocol");
    const good = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(good.buildUrl("/a/b", { q: "1" }).toString()).toBe("https://management.azure.com/a/b?q=1");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.metricsList({ resourceUri: RESOURCE }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("times out a hanging request", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.metricsList({ resourceUri: RESOURCE })).rejects.toThrow("timed out");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /{resourceUri}/providers/microsoft.insights/metrics"]);
    for (const tool of MCP_TOOLS) {
      expect(tool.operationId).toBe("Metrics_List");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("metrics_list handler executes the SDK call and serializes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "metrics_list");
    if (!tool) {
      throw new Error("metrics_list tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE, resultType: "Data" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(METRICS));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("resultType")).toBe("Data");
  });

  test("metrics_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("metrics_list", { resourceUri: RESOURCE, resultType: "Nope" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("metrics_list", { resourceUri: RESOURCE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools error and listTools reports the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(METRICS)).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("metrics_list");
  });

  test("handler surfaces network errors as MCP error results", async () => {
    const failing: FetchLike = () => Promise.reject(new Error("network down"));
    const server = createMcpServer(new OrchidClient({ fetch: failing, maxRetries: 0 }));
    const result = await server.callTool("metrics_list", { resourceUri: RESOURCE });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("network down");
  });
});
