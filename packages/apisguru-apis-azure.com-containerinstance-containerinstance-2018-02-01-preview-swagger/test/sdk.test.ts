import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ENDPOINT_TEMPLATES,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  resolvePath,
  type ContainerExecResponse,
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
  id: "/subscriptions/subid/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1",
  location: "WestUs",
  name: "demo1",
  type: "Microsoft.ContainerInstance/containerGroups",
  properties: {
    containers: [
      {
        name: "demo1",
        properties: {
          image: "nginx",
          resources: { requests: { cpu: 1, memoryInGB: 1.5 } },
        },
      },
    ],
    osType: "Linux",
    provisioningState: "Succeeded",
  },
};

const GROUP_LIST: ContainerGroupListResult = { value: [GROUP] };

const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.ContainerInstance/containerGroups/read",
      display: { provider: "Microsoft Container Instance", resource: "Container Group" },
      origin: "User",
    },
  ],
};

const USAGES: UsageListResult = {
  value: [{ currentValue: 1, limit: 2000, name: { value: "ContainerGroups" }, unit: "Count" }],
};

const EXEC: ContainerExecResponse = { password: "password", webSocketUri: "wss://web-socket-uri" };

const LOGS: Logs = { content: "log content" };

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
    ]);
    expect(new Set(keys).size).toBe(10);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(ENDPOINT_TEMPLATES[endpoint.operationId]).toBe(endpoint.path);
    }
  });

  test("resolvePath substitutes and encodes template parameters", () => {
    expect(
      resolvePath(ENDPOINT_TEMPLATES["ContainerLogs_List"] ?? "", {
        subscriptionId: "sub",
        resourceGroupName: "rg one",
        containerGroupName: "cg",
        containerName: "c/1",
      })
    ).toBe(
      "/subscriptions/sub/resourceGroups/rg%20one/providers/Microsoft.ContainerInstance/containerGroups/cg/containers/c%2F1/logs"
    );
    expect(resolvePath("/plain/path", {})).toBe("/plain/path");
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    await expect(client.operationsList()).resolves.toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerInstance/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("containerGroupsList and containerGroupUsageList interpolate path params", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/usages") ? json(USAGES) : json(GROUP_LIST)
    );
    const client = createClient({ fetch });
    await expect(client.containerGroupsList({ subscriptionId: "sub id" })).resolves.toEqual(GROUP_LIST);
    await expect(
      client.containerGroupUsageList({ subscriptionId: "sub id", location: "westcentralus" })
    ).resolves.toEqual(USAGES);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.ContainerInstance/containerGroups"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.ContainerInstance/locations/westcentralus/usages"
    );
  });

  test("containerGroupsGet sends the bearer token and resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await expect(
      client.containerGroupsGet({
        subscriptionId: "sub",
        resourceGroupName: "demo",
        containerGroupName: "demo1",
      })
    ).resolves.toEqual(GROUP);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1"
    );
  });

  test("containerGroupsListByResourceGroup targets the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = new OrchidClient({ fetch });
    await expect(
      client.containerGroupsListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "demo" })
    ).resolves.toEqual(GROUP_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups"
    );
  });

  test("containerGroupsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.containerGroupsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      body: GROUP,
    });
    expect(created.properties.osType).toBe("Linux");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GROUP);
  });

  test("containerGroupsUpdate issues PATCH with the tags body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...GROUP, tags: { tag1key: "tag1Value" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.containerGroupsUpdate({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      body: { tags: { tag1key: "tag1Value" } },
    });
    expect(updated.tags).toEqual({ tag1key: "tag1Value" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { tag1key: "tag1Value" } }));
  });

  test("containerGroupsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.containerGroupsDelete({
        subscriptionId: "sub",
        resourceGroupName: "demo",
        containerGroupName: "demo1",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("startContainerLaunchExec posts the exec request", async () => {
    const { fetch, calls } = mockFetch(() => json(EXEC));
    const client = new OrchidClient({ fetch });
    await expect(
      client.startContainerLaunchExec({
        subscriptionId: "sub",
        resourceGroupName: "demo",
        containerGroupName: "demo1",
        containerName: "container1",
        body: { command: "/bin/sh", terminalSize: { cols: 80, rows: 24 } },
      })
    ).resolves.toEqual(EXEC);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1/containers/container1/exec"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      command: "/bin/sh",
      terminalSize: { cols: 80, rows: 24 },
    });
  });

  test("containerLogsList forwards the tail query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGS));
    const client = new OrchidClient({ fetch });
    await expect(
      client.containerLogsList({
        subscriptionId: "sub",
        resourceGroupName: "demo",
        containerGroupName: "demo1",
        containerName: "container1",
        tail: 10,
      })
    ).resolves.toEqual(LOGS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1/containers/container1/logs"
    );
    expect(url.searchParams.get("tail")).toBe("10");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.containerGroupsGet({ subscriptionId: "s", resourceGroupName: "rg", containerGroupName: "cg" })
    ).resolves.toEqual(GROUP);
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
    expect(() =>
      client.containerGroupsList({ subscriptionId: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in a header value", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, headers: { "x-trace": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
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

  test("container_groups_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("container_groups_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("container_groups_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      containerGroupName: "cg",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("container_groups_list_by_resource_group returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(GROUP_LIST)).fetch }));
    const ok = await server.callTool("container_groups_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "demo",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(GROUP_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("container_groups_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_groups_delete");
    if (!tool) {
      throw new Error("container_groups_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("container_groups_update maps tags onto the PATCH request body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_groups_update");
    if (!tool) {
      throw new Error("container_groups_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      tags: { env: "prod" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { env: "prod" } }));
  });

  test("start_container_launch_exec and container_logs_list wire through the SDK", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/exec") ? json(EXEC) : json(LOGS)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const exec = await server.callTool("start_container_launch_exec", {
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      containerName: "container1",
      body: { command: "ls" },
    });
    expect(exec.isError).toBeUndefined();
    expect(exec.content[0]?.text).toBe(JSON.stringify(EXEC));
    const logs = await server.callTool("container_logs_list", {
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      containerName: "container1",
      tail: 5,
    });
    expect(logs.isError).toBeUndefined();
    expect(logs.content[0]?.text).toBe(JSON.stringify(LOGS));
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET"]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("tail")).toBe("5");
  });

  test("container_group_usage_list rejects invalid locations and returns usage data", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(USAGES)).fetch }));
    const invalid = await server.callTool("container_group_usage_list", {
      subscriptionId: "sub",
      location: "",
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("container_group_usage_list", {
      subscriptionId: "sub",
      location: "westcentralus",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(USAGES));
  });

  test("container_groups_create_or_update forwards the container group body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_groups_create_or_update");
    if (!tool) {
      throw new Error("container_groups_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      body: GROUP,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GROUP);
  });
});
