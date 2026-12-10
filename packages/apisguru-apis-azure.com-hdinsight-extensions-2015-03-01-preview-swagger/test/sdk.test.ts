import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HdInsightExtensionsClient,
  SDK_ENDPOINTS,
  createClient,
  type Extension,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const CLUSTER = "cluster1";
const EXTENSION = "clustermonitoring";
const CLUSTER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HDInsight/clusters/${CLUSTER}`;
const CLUSTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `DELETE ${CLUSTER_TEMPLATE}/extensions/clustermonitoring`,
      `GET ${CLUSTER_TEMPLATE}/extensions/clustermonitoring`,
      `PUT ${CLUSTER_TEMPLATE}/extensions/clustermonitoring`,
      `DELETE ${CLUSTER_TEMPLATE}/extensions/{extensionName}`,
      `GET ${CLUSTER_TEMPLATE}/extensions/{extensionName}`,
      `PUT ${CLUSTER_TEMPLATE}/extensions/{extensionName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS).toHaveLength(6);
  });
});

describe("HdInsightExtensionsClient", () => {
  test("getMonitoringStatus targets the management host with api-version and auth", async () => {
    const payload = { clusterMonitoringEnabled: true, workspaceId: "ws-1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new HdInsightExtensionsClient({ fetch, token: "secret-token" });
    const result = await client.getMonitoringStatus(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${CLUSTER_PATH}/extensions/clustermonitoring`);
    expect(url.searchParams.get("api-version")).toBe("2015-03-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("enableMonitoring sends a JSON body and returns 202 headers", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response("", {
          status: 202,
          headers: {
            Location: `https://management.azure.com${CLUSTER_PATH}/extensions/clustermonitoring`,
            "Retry-After": "30",
          },
        })
    );
    const client = createClient({ fetch });
    const result = await client.enableMonitoring(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, {
      workspaceId: "ws-1",
      primaryKey: "key-1",
    });
    expect(result.status).toBe(202);
    expect(result.retryAfter).toBe("30");
    expect(result.location?.endsWith("/extensions/clustermonitoring")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ workspaceId: "ws-1", primaryKey: "key-1" });
  });

  test("disableMonitoring issues a DELETE and createExtension a PUT with the extension body", async () => {
    const body: Extension = { workspaceId: "ws-2", primaryKey: "key-2" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 200 }) : json(body, 200)
    );
    const client = new HdInsightExtensionsClient({ fetch });
    const disabled = await client.disableMonitoring(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER);
    expect(disabled.status).toBe(200);
    expect(calls[0]?.method).toBe("DELETE");

    const created = await client.createExtension(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, EXTENSION, body);
    expect(created.status).toBe(200);
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/extensions/${EXTENSION}`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(body);
  });

  test("getExtension decodes the extension and deleteExtension resolves for an empty 202", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ workspaceId: "ws-3", primaryKey: "key-3" })
        : new Response(null, { status: 202 })
    );
    const client = createClient({ fetch });
    const extension = await client.getExtension(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, EXTENSION);
    expect(extension).toEqual({ workspaceId: "ws-3", primaryKey: "key-3" });
    expect(calls[0]?.method).toBe("GET");

    const deleted = await client.deleteExtension(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, EXTENSION);
    expect(deleted.status).toBe(202);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ clusterMonitoringEnabled: false })
    );
    const client = new HdInsightExtensionsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMonitoringStatus(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER)).resolves.toEqual({
      clusterMonitoringEnabled: false,
    });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const failing = new HdInsightExtensionsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getExtension(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, EXTENSION)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.code).toBe("Unavailable");
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and non-http base URLs", async () => {
    const traversal = new HdInsightExtensionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getExtension(SUBSCRIPTION, "..", CLUSTER, EXTENSION)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new HdInsightExtensionsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.getMonitoringStatus(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER)
    ).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new HdInsightExtensionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");

    const crlf = new HdInsightExtensionsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(crlf.getMonitoringStatus(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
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

  test("extension_get_monitoring_status handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ clusterMonitoringEnabled: true }));
    const tools = createMcpTools(new HdInsightExtensionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "extension_get_monitoring_status");
    if (!tool) {
      throw new Error("extension_get_monitoring_status tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"clusterMonitoringEnabled\":true}");
    expect(calls[0]?.method).toBe("GET");
  });

  test("extension_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new HdInsightExtensionsClient({ fetch }));
    const invalid = await server.callTool("extension_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      extensionName: EXTENSION,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("extension_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      extensionName: EXTENSION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("extension_enable_monitoring forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new HdInsightExtensionsClient({ fetch }));
    const result = await server.callTool("extension_enable_monitoring", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      body: { workspaceId: "ws-9", primaryKey: "key-9" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ workspaceId: "ws-9", primaryKey: "key-9" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
