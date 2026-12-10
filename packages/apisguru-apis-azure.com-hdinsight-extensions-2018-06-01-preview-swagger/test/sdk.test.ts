import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClusterMonitoringResponse,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg1", clusterName: "cluster1" } as const;
const CLUSTER_ROOT = "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.HDInsight/clusters/cluster1";
const MONITORING_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/clustermonitoring";
const EXTENSION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/{extensionName}";

const EXTENSION: Extension = { primaryKey: "key", workspaceId: "workspace-id" };

const MONITORING_STATUS: ClusterMonitoringResponse = {
  clusterMonitoringEnabled: true,
  workspaceId: "workspace-id",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `DELETE ${MONITORING_TEMPLATE}`,
      `GET ${MONITORING_TEMPLATE}`,
      `PUT ${MONITORING_TEMPLATE}`,
      `DELETE ${EXTENSION_TEMPLATE}`,
      `GET ${EXTENSION_TEMPLATE}`,
      `PUT ${EXTENSION_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("extensionsGetMonitoringStatus hits the monitoring path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(MONITORING_STATUS));
    const client = new OrchidClient({ fetch });
    const result = await client.extensionsGetMonitoringStatus(SCOPE);
    expect(result).toEqual(MONITORING_STATUS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${CLUSTER_ROOT}/extensions/clustermonitoring`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("extensionsEnableMonitoring issues PUT with the OMS body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    await client.extensionsEnableMonitoring({
      ...SCOPE,
      body: { primaryKey: "key", workspaceId: "workspace-id" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ primaryKey: "key", workspaceId: "workspace-id" });
  });

  test("extensionsDisableMonitoring issues DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.extensionsDisableMonitoring(SCOPE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_ROOT}/extensions/clustermonitoring`);
  });

  test("extensionsGet encodes the extension name and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(EXTENSION));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.extensionsGet({ ...SCOPE, extensionName: "cluster monitoring" });
    expect(result).toEqual(EXTENSION);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_ROOT}/extensions/cluster%20monitoring`);
  });

  test("extensionsCreate issues PUT with the extension body", async () => {
    const { fetch, calls } = mockFetch(() => json(EXTENSION, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.extensionsCreate({
      ...SCOPE,
      extensionName: "clustermonitoring",
      body: EXTENSION,
    });
    expect(result).toEqual(EXTENSION);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(EXTENSION);
  });

  test("extensionsDelete issues DELETE on the extension path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.extensionsDelete({ ...SCOPE, extensionName: "clustermonitoring" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_ROOT}/extensions/clustermonitoring`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(EXTENSION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.extensionsGet({ ...SCOPE, extensionName: "clustermonitoring" })).resolves.toEqual(
      EXTENSION
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.extensionsGetMonitoringStatus(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.extensionsGetMonitoringStatus(SCOPE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.extensionsGetMonitoringStatus(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub")).toThrow("Unsupported protocol");
    expect(() =>
      client.extensionsGet({ subscriptionId: "", resourceGroupName: "rg", clusterName: "c", extensionName: "e" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.extensionsGetMonitoringStatus(SCOPE, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain(`PUT ${EXTENSION_TEMPLATE}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("extensions_get_monitoring_status handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(MONITORING_STATUS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "extensions_get_monitoring_status");
    if (!tool) {
      throw new Error("extensions_get_monitoring_status tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(MONITORING_STATUS));
  });

  test("extensions_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("extensions_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("extensions_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      clusterName: "cluster1",
      extensionName: "clustermonitoring",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("extensions_create sends the body and serializes the response", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(EXTENSION)).fetch }));
    const ok = await server.callTool("extensions_create", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      clusterName: "cluster1",
      extensionName: "clustermonitoring",
      body: EXTENSION,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(EXTENSION));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("extensions_enable_monitoring and extensions_delete serialize empty results", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const enable = tools.find((entry) => entry.name === "extensions_enable_monitoring");
    const remove = tools.find((entry) => entry.name === "extensions_delete");
    if (!enable || !remove) {
      throw new Error("monitoring tools missing");
    }
    const enabled = await enable.handler({ ...SCOPE, body: { workspaceId: "workspace-id" } });
    expect(enabled.isError).toBeUndefined();
    expect(enabled.content[0]?.text).toBe("null");
    const deleted = await remove.handler({ ...SCOPE, extensionName: "clustermonitoring" });
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("extensions_disable_monitoring rejects unknown fields", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => new Response(null)).fetch }));
    const result = await server.callTool("extensions_disable_monitoring", { ...SCOPE, extra: 1 });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
