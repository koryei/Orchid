import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AzureMetricsClient,
  SDK_ENDPOINTS,
  createClient,
  type AzureMetricsDocument,
  type FetchLike,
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

const SUBSCRIPTION = "b7ac8a0c-fbae-4e29-a0f7-09999b8857a1";

const IDS = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "CowsSeller",
  resourceProvider: "Microsoft.Storage",
  resourceTypeName: "storageAccounts",
  resourceName: "cowssellerstore",
} as const;

const METRICS_PATH = `/subscriptions/${SUBSCRIPTION}/resourcegroups/CowsSeller/providers/Microsoft.Storage/storageAccounts/cowssellerstore/metrics`;

const DOCUMENT: AzureMetricsDocument = {
  time: "2017-02-24T22:24:43Z",
  data: {
    baseData: {
      namespace: "Microsoft.Storage/storageAccounts",
      metric: "CowsSold",
      dimNames: ["color"],
      series: [{ dimValues: ["brown"], min: 1, max: 5, sum: 12, count: 4 }],
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProvider}/{resourceTypeName}/{resourceName}/metrics",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Metrics_Create");
  });
});

describe("AzureMetricsClient", () => {
  test("createMetrics posts JSON to the monitoring host with auth and content length", async () => {
    const { fetch, calls } = mockFetch(() => json({ statusCode: 200 }));
    const client = new AzureMetricsClient({ fetch, token: "secret-token" });
    const result = await client.createMetrics(IDS, DOCUMENT);

    expect(result).toEqual({ statusCode: 200 });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://monitoring.azure.com");
    expect(url.pathname).toBe(METRICS_PATH);
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.headers.get("Content-Length")).toBe(String(new TextEncoder().encode(call?.body ?? "").length));
    expect(JSON.parse(call?.body ?? "{}")).toEqual(DOCUMENT);
  });

  test("createClient is a thin factory over the same client behaviour", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 201 }));
    const client = createClient({ fetch, baseUrl: "https://monitoring.azure.com/" });
    const result = await client.createMetrics(IDS, DOCUMENT);
    expect(result).toEqual({ statusCode: 201 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(METRICS_PATH);
    expect(client.baseUrl).toBe("https://monitoring.azure.com/");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ statusCode: 200 })
    );
    const client = new AzureMetricsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createMetrics(IDS, DOCUMENT)).resolves.toEqual({ statusCode: 200 });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when the service keeps failing", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new AzureMetricsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createMetrics(IDS, DOCUMENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported protocols", async () => {
    const traversal = new AzureMetricsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.createMetrics({ ...IDS, resourceName: ".." }, DOCUMENT)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new AzureMetricsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.createMetrics(IDS, DOCUMENT)).rejects.toThrow("Malformed JSON response");

    expect(() => new AzureMetricsClient({ baseUrl: "ftp://example.test" }).buildUrl("/metrics")).toThrow(
      "Unsupported protocol"
    );

    const crlf = new AzureMetricsClient({
      headers: { "X-Test": "a\r\nb" },
      fetch: mockFetch(() => json({})).fetch,
      maxRetries: 0,
    });
    await expect(crlf.createMetrics(IDS, DOCUMENT)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts the request when the per-call signal fires", async () => {
    const controller = new AbortController();
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new AzureMetricsClient({ fetch: hanging, maxRetries: 0 });
    const pending = client.createMetrics(IDS, DOCUMENT, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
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

  test("metrics_create handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ statusCode: 200 }));
    const tools = createMcpTools(new AzureMetricsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "metrics_create");
    if (!tool) {
      throw new Error("metrics_create tool missing");
    }
    const result = await tool.handler({ ...IDS, body: DOCUMENT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"statusCode":200}');
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(DOCUMENT);
  });

  test("metrics_create validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new AzureMetricsClient({ fetch }));
    const invalid = await server.callTool("metrics_create", { ...IDS, body: { time: "" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("metrics_create", { ...IDS, body: DOCUMENT });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools fail and the server lists its catalogue", async () => {
    const server = createMcpServer(new AzureMetricsClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("metrics_create");
    expect(server.name).toContain("monitor-metricscreate_api");
    expect(server.version).toBe("0.0.1");
  });
});
