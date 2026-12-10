import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ContainerGroup,
  type ContainerGroupListResult,
  type FetchLike,
  type Logs,
  type OperationListResult,
  type UsageListResult,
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

const GROUP: ContainerGroup = {
  id: "/subscriptions/sub/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1",
  location: "WestUs",
  name: "demo1",
  type: "Microsoft.ContainerInstance/containerGroups",
  properties: {
    containers: [
      {
        name: "demo1",
        properties: {
          image: "nginx",
          ports: [{ port: 80 }],
          resources: { requests: { cpu: 1, memoryInGB: 1.5 } },
        },
      },
    ],
    ipAddress: { ip: "10.0.0.1", ports: [{ port: 80, protocol: "TCP" }], type: "Public" },
    osType: "Linux",
    provisioningState: "Succeeded",
    restartPolicy: "Always",
  },
};

const GROUP_LIST: ContainerGroupListResult = {
  nextLink: "https://management.azure.com/next",
  value: [GROUP],
};

const USAGES: UsageListResult = {
  value: [{ currentValue: 1, limit: 2000, name: { value: "ContainerGroups" }, unit: "Count" }],
};

const OPERATIONS: OperationListResult = {
  value: [{ name: "Microsoft.ContainerInstance/containerGroups/read", origin: "User" }],
};

const GROUP_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "demo",
  containerGroupName: "demo1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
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
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerInstance/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("containerGroupsList and usage list interpolate and encode path params", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/usages") ? json(USAGES) : json(GROUP_LIST)
    );
    const client = createClient({ fetch });
    const groups = await client.containerGroupsList({ subscriptionId: "sub id" });
    expect(groups).toEqual(GROUP_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.ContainerInstance/containerGroups"
    );
    const usages = await client.containerGroupUsageList({
      subscriptionId: "sub",
      location: "westcentralus",
    });
    expect(usages).toEqual(USAGES);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.ContainerInstance/locations/westcentralus/usages"
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2018-04-01");
  });

  test("containerGroupsListByResourceGroup uses the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.containerGroupsListByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "demo",
    });
    expect(result).toEqual(GROUP_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups"
    );
  });

  test("containerGroupsGet sends the bearer token and GET on the group path", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.containerGroupsGet(GROUP_PARAMS);
    expect(result).toEqual(GROUP);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1"
    );
  });

  test("containerGroupsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.containerGroupsCreateOrUpdate({ ...GROUP_PARAMS, body: GROUP });
    expect(result.name).toBe("demo1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GROUP);
  });

  test("containerGroupsUpdate issues PATCH with just tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...GROUP, tags: { tag1key: "tag1Value" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.containerGroupsUpdate({
      ...GROUP_PARAMS,
      body: { tags: { tag1key: "tag1Value" } },
    });
    expect(result.tags).toEqual({ tag1key: "tag1Value" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1key: "tag1Value" } });
  });

  test("containerGroupsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.containerGroupsDelete(GROUP_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("startContainerLaunchExec posts the exec request", async () => {
    const { fetch, calls } = mockFetch(() => json({ password: "pw", webSocketUri: "wss://ws" }));
    const client = new OrchidClient({ fetch });
    const result = await client.startContainerLaunchExec({
      ...GROUP_PARAMS,
      containerName: "container1",
      body: { command: "/bin/sh", terminalSize: { column: 80, row: 24 } },
    });
    expect(result.webSocketUri).toBe("wss://ws");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1/containers/container1/exec"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      command: "/bin/sh",
      terminalSize: { column: 80, row: 24 },
    });
  });

  test("containerLogsList forwards the tail query parameter", async () => {
    const logs: Logs = { content: "log content" };
    const { fetch, calls } = mockFetch(() => json(logs));
    const client = new OrchidClient({ fetch });
    const result = await client.containerLogsList({
      ...GROUP_PARAMS,
      containerName: "container1",
      tail: 10,
    });
    expect(result).toEqual(logs);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("tail")).toBe("10");
    expect(url.pathname.endsWith("/containers/container1/logs")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.containerGroupsGet(GROUP_PARAMS)).resolves.toEqual(GROUP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ContainerInstance/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.containerGroupsGet({ ...GROUP_PARAMS, containerGroupName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: value" });
    await expect(client.containerGroupsGet(GROUP_PARAMS)).rejects.toThrow("CRLF");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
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
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("container_group_usage_list handler validates input and returns usage", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(USAGES)).fetch }));
    const invalid = await server.callTool("container_group_usage_list", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("container_group_usage_list", {
      subscriptionId: "sub",
      location: "westcentralus",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(USAGES));
  });

  test("container_groups_get reports HTTP failures with status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("container_groups_get", GROUP_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("container_groups_create_or_update forwards the body through the handler", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_groups_create_or_update");
    if (!tool) {
      throw new Error("container_groups_create_or_update tool missing");
    }
    const result = await tool.handler({ ...GROUP_PARAMS, body: GROUP });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GROUP);
  });

  test("container_logs_list handler forwards tail and container_groups_delete serializes null", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/logs")
        ? json({ content: "log content" })
        : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const logs = await server.callTool("container_logs_list", {
      ...GROUP_PARAMS,
      containerName: "container1",
      tail: 5,
    });
    expect(logs.isError).toBeUndefined();
    expect(logs.content[0]?.text).toBe(JSON.stringify({ content: "log content" }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("tail")).toBe("5");
    const deleted = await server.callTool("container_groups_delete", GROUP_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("start_container_launch_exec rejects a malformed terminal size", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("start_container_launch_exec", {
      ...GROUP_PARAMS,
      containerName: "container1",
      body: { terminalSize: { column: "wide" } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
