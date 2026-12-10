import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerInstanceClient,
  SDK_ENDPOINTS,
  createClient,
  type ContainerGroup,
  type ContainerGroupListResult,
  type FetchLike,
  type OperationListResult,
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

const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.ContainerInstance/containerGroups/read",
      origin: "User",
      display: {
        provider: "Microsoft Container Instance",
        resource: "Container Group",
        operation: "Get Container Groups",
        description: "Get all container goups.",
      },
    },
  ],
};

const GROUP: ContainerGroup = {
  id: "/subscriptions/subid/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1",
  location: "WestUs",
  name: "demo1",
  type: "Microsoft.ContainerInstance/containerGroups",
  properties: {
    osType: "Linux",
    provisioningState: "Succeeded",
    containers: [{ name: "demo1", properties: { image: "nginx" } }],
  },
};

const GROUP_LIST: ContainerGroupListResult = { value: [GROUP] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.ContainerInstance/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/exec",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/restart",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/stop",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("ContainerInstanceClient", () => {
  test("listOperations sends api-version and Authorization", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new ContainerInstanceClient({ fetch, accessToken: "token-value" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerInstance/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-09-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listContainerGroups fills the subscription path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = createClient({ fetch, subscriptionId: "subid" });
    const result = await client.listContainerGroups();
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.ContainerInstance/containerGroups"
    );
    expect(() => createClient({ fetch }).listContainerGroups()).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("listContainerGroupUsages encodes the location segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ currentValue: 1, limit: 2000, unit: "Count" }] }));
    const client = new ContainerInstanceClient({ fetch });
    const result = await client.listContainerGroupUsages("west central/us", { subscriptionId: "subid" });
    expect(result.value?.[0]?.limit).toBe(2000);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.ContainerInstance/locations/west%20central%2Fus/usages"
    );
  });

  test("listContainerGroupsByResourceGroup builds the nested resource path", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = new ContainerInstanceClient({ fetch, subscriptionId: "subid" });
    await client.listContainerGroupsByResourceGroup("demo");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups"
    );
  });

  test("getContainerGroup returns the parsed resource", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new ContainerInstanceClient({ fetch, subscriptionId: "subid" });
    const result = await client.getContainerGroup({ resourceGroupName: "demo", containerGroupName: "demo1" });
    expect(result.name).toBe("demo1");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1"
    );
  });

  test("createOrUpdateContainerGroup issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const client = new ContainerInstanceClient({ fetch, subscriptionId: "subid" });
    const result = await client.createOrUpdateContainerGroup(
      { resourceGroupName: "demo", containerGroupName: "demo1" },
      { location: "WestUs", properties: { osType: "Linux" } }
    );
    expect(result.name).toBe("demo1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "WestUs",
      properties: { osType: "Linux" },
    });
  });

  test("updateContainerGroup issues PATCH with tags", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new ContainerInstanceClient({ fetch, subscriptionId: "subid" });
    await client.updateContainerGroup(
      { resourceGroupName: "demoResource", containerGroupName: "demo1" },
      { tags: { tag1key: "tag1Value" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1key: "tag1Value" } });
  });

  test("deleteContainerGroup tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ContainerInstanceClient({ fetch, subscriptionId: "subid" });
    const result = await client.deleteContainerGroup({ resourceGroupName: "demo", containerGroupName: "demo1" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("executeContainerCommand posts the exec request", async () => {
    const { fetch, calls } = mockFetch(() => json({ password: "password", webSocketUri: "wss://web-socket-uri" }));
    const client = new ContainerInstanceClient({ fetch, subscriptionId: "subid" });
    const result = await client.executeContainerCommand(
      { resourceGroupName: "demo", containerGroupName: "demo1", containerName: "container1" },
      { command: "/bin/sh", terminalSize: { cols: 80, rows: 24 } }
    );
    expect(result.webSocketUri).toBe("wss://web-socket-uri");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/containers/container1/exec")).toBe(true);
  });

  test("listContainerLogs forwards the tail query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: "log content" }));
    const client = new ContainerInstanceClient({ fetch, subscriptionId: "subid" });
    const result = await client.listContainerLogs({
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      containerName: "container1",
      tail: 10,
    });
    expect(result.content).toBe("log content");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/containers/container1/logs")).toBe(true);
    expect(url.searchParams.get("tail")).toBe("10");
  });

  test("restart and stop accept an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ContainerInstanceClient({ fetch, subscriptionId: "subid" });
    await client.restartContainerGroup({ resourceGroupName: "demo", containerGroupName: "demo1" });
    await client.stopContainerGroup({ resourceGroupName: "demo", containerGroupName: "demo1" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/restart")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/stop")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json(GROUP_LIST)
    );
    const client = new ContainerInstanceClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: "subid" });
    await expect(client.listContainerGroups()).resolves.toEqual(GROUP_LIST);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, title: "down" }, 503));
    const client = new ContainerInstanceClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: "subid" });
    const error = await client.listContainerGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 404, title: "missing" }, 404));
    const client = new ContainerInstanceClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ContainerInstanceClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new ContainerInstanceClient({ baseUrl: "ftp://example.test" }).buildUrl("/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new ContainerInstanceClient({ baseUrl: "https://management.azure.com" }).buildUrl("//evil.test/path")
    ).toThrow("URL origin mismatch");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new ContainerInstanceClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Evil": "a\r\nX-Injected: 1" },
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ContainerInstanceClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain("GET /providers/Microsoft.ContainerInstance/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/exec"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new ContainerInstanceClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("container_groups_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ status: 401, title: "unauthorized" }, 401));
    const server = createMcpServer(new ContainerInstanceClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("container_groups_get", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("container_groups_get", {
      resourceGroupName: "demo",
      containerGroupName: "demo1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("container_groups_restart returns null for an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new ContainerInstanceClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "container_groups_restart");
    if (!tool) {
      throw new Error("container_groups_restart tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "demo", containerGroupName: "demo1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });

  test("create_or_update tool serialises the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const server = createMcpServer(new ContainerInstanceClient({ fetch, subscriptionId: "subid" }));
    const ok = await server.callTool("container_groups_create_or_update", {
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      body: { location: "WestUs", properties: { osType: "Linux" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "WestUs",
      properties: { osType: "Linux" },
    });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
