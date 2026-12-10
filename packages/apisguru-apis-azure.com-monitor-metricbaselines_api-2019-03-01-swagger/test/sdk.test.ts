import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandResourceUri,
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

const RESOURCE_URI =
  "subscriptions/b368ca2f-e298-46b7-b0ab-012281956afa/resourceGroups/vms/providers/Microsoft.Compute/virtualMachines/vm1";

const BASELINES_PAYLOAD = {
  value: [
    {
      id: "/subscriptions/x/resourceGroups/y/providers/Microsoft.Compute/virtualMachines/DemoVM1/providers/microsoft.insights/metricBaselines/Percentage CPU",
      name: "Percentage CPU",
      type: "microsoft.insights/metricBaselines",
      properties: {
        interval: "PT1H",
        namespace: "microsoft.compute/virtualmachines",
        timespan: "2019-03-12T11:00:00.000Z/2019-03-12T12:00:00.000Z",
        baselines: [
          {
            aggregation: "average",
            dimensions: [],
            metadata: [{ name: "ErrorType", value: "TooManyAnomalies" }],
            timestamps: ["2019-03-12T11:00:00.000Z"],
            data: [
              {
                sensitivity: "Low",
                lowThresholds: [30],
                highThresholds: [90.3453],
              },
            ],
          },
        ],
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{resourceUri}/providers/microsoft.insights/metricBaselines",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Baselines_List");
  });

  test("expandResourceUri keeps slashes but encodes segments", () => {
    expect(expandResourceUri("/subscriptions/a/resourceGroups/b")).toBe(
      "subscriptions/a/resourceGroups/b"
    );
    expect(expandResourceUri("subscriptions/a name")).toBe("subscriptions/a%20name");
  });

  test("expandResourceUri rejects traversal and empty input", () => {
    expect(() => expandResourceUri("subscriptions/../secrets")).toThrow("path traversal");
    expect(() => expandResourceUri("")).toThrow("must not be empty");
    expect(() => expandResourceUri("///")).toThrow("must not be empty");
  });
});

describe("OrchidClient", () => {
  test("listMetricBaselines decodes the response and sets the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(BASELINES_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.listMetricBaselines({ resourceUri: RESOURCE_URI });
    expect(JSON.stringify(result)).toBe(JSON.stringify(BASELINES_PAYLOAD));
    expect(result.value?.[0]?.name).toBe("Percentage CPU");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/${RESOURCE_URI}/providers/microsoft.insights/metricBaselines`);
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
  });

  test("listMetricBaselines forwards every optional query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.listMetricBaselines({
      resourceUri: RESOURCE_URI,
      apiVersion: "2019-03-01",
      metricnames: "Percentage CPU",
      metricnamespace: "microsoft.compute/virtualmachines",
      timespan: "2019-03-12T11:00:00.000Z/2019-03-12T12:00:00.000Z",
      interval: "PT1H",
      aggregation: "average",
      sensitivities: "Low,Medium",
      filter: "A eq 'a1' and B eq '*'",
      resultType: "Metadata",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("metricnames")).toBe("Percentage CPU");
    expect(url.searchParams.get("metricnamespace")).toBe("microsoft.compute/virtualmachines");
    expect(url.searchParams.get("interval")).toBe("PT1H");
    expect(url.searchParams.get("aggregation")).toBe("average");
    expect(url.searchParams.get("sensitivities")).toBe("Low,Medium");
    expect(url.searchParams.get("$filter")).toBe("A eq 'a1' and B eq '*'");
    expect(url.searchParams.get("resultType")).toBe("Metadata");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listMetricBaselines({ resourceUri: RESOURCE_URI });
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listMetricBaselines({ resourceUri: RESOURCE_URI })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listMetricBaselines({ resourceUri: RESOURCE_URI })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listMetricBaselines({ resourceUri: RESOURCE_URI })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listMetricBaselines({ resourceUri: RESOURCE_URI }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(client.listMetricBaselines({ resourceUri: RESOURCE_URI })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /{resourceUri}/providers/microsoft.insights/metricBaselines"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("baselines_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(BASELINES_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "baselines_list");
    if (!tool) {
      throw new Error("baselines_list tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI, resultType: "Data" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.value[0].name).toBe("Percentage CPU");
  });

  test("baselines_list rejects invalid resultType and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("baselines_list", {
      resourceUri: RESOURCE_URI,
      resultType: "Everything",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("baselines_list", { resourceUri: RESOURCE_URI });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
