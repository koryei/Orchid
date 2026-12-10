import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathParam,
  fillPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const scope = {
  subscriptionId: "a7f23fdb-e626-4f95-89aa-3a360a90861e",
  resourceGroupName: "viv_rg",
  resourceNamespace: "Microsoft.Compute",
  resourceType: "virtualMachines",
  resourceName: "Canary-WLI-2",
};

const resourcePrefix =
  "/subscriptions/a7f23fdb-e626-4f95-89aa-3a360a90861e/resourceGroups/viv_rg/providers/Microsoft.Compute/virtualMachines/Canary-WLI-2/providers/Microsoft.WorkloadMonitor";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.WorkloadMonitor/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/componentsSummary",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/monitorInstancesSummary",
      `GET ${resourcePrefix.replace(scope.subscriptionId, "{subscriptionId}").replace("viv_rg", "{resourceGroupName}").replace("Microsoft.Compute", "{resourceNamespace}").replace("virtualMachines", "{resourceType}").replace("Canary-WLI-2", "{resourceName}")}/components`,
      `GET ${resourcePrefix.replace(scope.subscriptionId, "{subscriptionId}").replace("viv_rg", "{resourceGroupName}").replace("Microsoft.Compute", "{resourceNamespace}").replace("virtualMachines", "{resourceType}").replace("Canary-WLI-2", "{resourceName}")}/components/{componentId}`,
      `GET ${resourcePrefix.replace(scope.subscriptionId, "{subscriptionId}").replace("viv_rg", "{resourceGroupName}").replace("Microsoft.Compute", "{resourceNamespace}").replace("virtualMachines", "{resourceType}").replace("Canary-WLI-2", "{resourceName}")}/monitorInstances`,
      `GET ${resourcePrefix.replace(scope.subscriptionId, "{subscriptionId}").replace("viv_rg", "{resourceGroupName}").replace("Microsoft.Compute", "{resourceNamespace}").replace("virtualMachines", "{resourceType}").replace("Canary-WLI-2", "{resourceName}")}/monitorInstances/{monitorInstanceId}`,
      `GET ${resourcePrefix.replace(scope.subscriptionId, "{subscriptionId}").replace("viv_rg", "{resourceGroupName}").replace("Microsoft.Compute", "{resourceNamespace}").replace("virtualMachines", "{resourceType}").replace("Canary-WLI-2", "{resourceName}")}/monitors`,
      `GET ${resourcePrefix.replace(scope.subscriptionId, "{subscriptionId}").replace("viv_rg", "{resourceGroupName}").replace("Microsoft.Compute", "{resourceNamespace}").replace("virtualMachines", "{resourceType}").replace("Canary-WLI-2", "{resourceName}")}/monitors/{monitorId}`,
      `PATCH ${resourcePrefix.replace(scope.subscriptionId, "{subscriptionId}").replace("viv_rg", "{resourceGroupName}").replace("Microsoft.Compute", "{resourceNamespace}").replace("virtualMachines", "{resourceType}").replace("Canary-WLI-2", "{resourceName}")}/monitors/{monitorId}`,
      `GET ${resourcePrefix.replace(scope.subscriptionId, "{subscriptionId}").replace("viv_rg", "{resourceGroupName}").replace("Microsoft.Compute", "{resourceNamespace}").replace("virtualMachines", "{resourceType}").replace("Canary-WLI-2", "{resourceName}")}/notificationSettings`,
      `GET ${resourcePrefix.replace(scope.subscriptionId, "{subscriptionId}").replace("viv_rg", "{resourceGroupName}").replace("Microsoft.Compute", "{resourceNamespace}").replace("virtualMachines", "{resourceType}").replace("Canary-WLI-2", "{resourceName}")}/notificationSettings/{notificationSettingName}`,
      `PUT ${resourcePrefix.replace(scope.subscriptionId, "{subscriptionId}").replace("viv_rg", "{resourceGroupName}").replace("Microsoft.Compute", "{resourceNamespace}").replace("virtualMachines", "{resourceType}").replace("Canary-WLI-2", "{resourceName}")}/notificationSettings/{notificationSettingName}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("path helpers", () => {
  test("fillPath substitutes and encodes parameters", () => {
    expect(fillPath("/a/{x}/b/{y}", { x: "one", y: "two words" })).toBe("/a/one/b/two%20words");
  });

  test("fillPath rejects missing parameters", () => {
    expect(() => fillPath("/a/{x}", {})).toThrow("Missing path parameter: x");
  });

  test("encodePathParam rejects traversal and separators", () => {
    expect(() => encodePathParam("")).toThrow("must not be empty");
    expect(() => encodePathParam("../secrets")).toThrow("Invalid path parameter");
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and decodes the operation list", async () => {
    const payload = { value: [{ name: "Microsoft.WorkloadMonitor/operations/read", origin: "user,system" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.WorkloadMonitor/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-08-31-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listComponentsSummary forwards OData query options and a custom api version", async () => {
    const payload = { value: [{ id: "/providers/Microsoft.WorkloadMonitor/componentsSummary" }], nextLink: "n" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listComponentsSummary({
      subscriptionId: scope.subscriptionId,
      select: "healthState",
      filter: "healthState eq 'Warning'",
      top: 5,
      skiptoken: "tok",
      apiVersion: "2019-01-01",
    });
    expect(result.nextLink).toBe("n");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${scope.subscriptionId}/providers/Microsoft.WorkloadMonitor/componentsSummary`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(url.searchParams.get("_select")).toBe("healthState");
    expect(url.searchParams.get("_filter")).toBe("healthState eq 'Warning'");
    expect(url.searchParams.get("_top")).toBe("5");
    expect(url.searchParams.get("_skiptoken")).toBe("tok");
  });

  test("listMonitorInstancesSummary omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listMonitorInstancesSummary({ subscriptionId: scope.subscriptionId });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["api-version"]);
    expect(url.pathname).toBe(
      `/subscriptions/${scope.subscriptionId}/providers/Microsoft.WorkloadMonitor/monitorInstancesSummary`
    );
  });

  test("getComponent builds the resource-scoped path with an encoded componentId", async () => {
    const payload = { id: "component", name: "ComponentId='abc'" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getComponent({ ...scope, componentId: "ComponentId='abc'", expand: "props" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${resourcePrefix}/components/ComponentId%3D'abc'`);
    expect(url.searchParams.get("_expand")).toBe("props");
  });

  test("updateMonitor issues a PATCH with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "monitor", properties: { monitorState: "Disabled" } }));
    const client = new OrchidClient({ fetch });
    const body = { properties: { monitorState: "Disabled" } };
    const result = await client.updateMonitor({ ...scope, monitorId: "1bbf53b8", body });
    expect(result.properties?.monitorState).toBe("Disabled");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${resourcePrefix}/monitors/1bbf53b8`);
  });

  test("putNotificationSetting issues a PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "setting", properties: { enabled: true } }));
    const client = new OrchidClient({ fetch });
    const result = await client.putNotificationSetting({
      ...scope,
      notificationSettingName: "default",
      body: { properties: { enabled: true } },
    });
    expect(result.properties).toEqual({ enabled: true });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${resourcePrefix}/notificationSettings/default`);
  });

  test("honours a custom baseUrl with a trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/arm/" });
    await client.listMonitorsByResource(scope);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/arm${resourcePrefix}/monitors`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listMonitorsByResource(scope)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.WorkloadMonitor/operations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workload_monitor_list_operations");
    if (!tool) {
      throw new Error("workload_monitor_list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("get_component handler validates input and builds the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "component" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("workload_monitor_get_component", { ...scope, componentId: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("workload_monitor_get_component", { ...scope, componentId: "abc" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${resourcePrefix}/components/abc`);
  });

  test("update_monitor handler forwards the PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "monitor" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("workload_monitor_update_monitor", {
      ...scope,
      monitorId: "m1",
      body: { properties: { monitorState: "Disabled" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { monitorState: "Disabled" } });
  });

  test("put_notification_setting handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "InternalError", message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("workload_monitor_put_notification_setting", {
      ...scope,
      notificationSettingName: "default",
      body: {},
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
    expect(failure.content[0]?.text.endsWith("boom")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
