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
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
  id: "/subscriptions/sub/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/mycontainers",
  location: "westus",
  name: "mycontainers",
  type: "Microsoft.ContainerInstance/containerGroups",
  properties: {
    containers: [
      {
        name: "mycontainers",
        properties: {
          image: "nginx",
          resources: { requests: { cpu: 1, memoryInGB: 1.5 } },
        },
      },
    ],
    osType: "Linux",
    restartPolicy: "Always",
    ipAddress: { ip: "13.64.70.13", ports: [{ port: 80, protocol: "TCP" }], type: "Public" },
    provisioningState: "Succeeded",
  },
};

const GROUP_LIST: ContainerGroupListResult = {
  value: [GROUP],
  nextLink: "https://management.azure.com/next",
};

const OPERATIONS: OperationListResult = {
  value: [{ name: "Microsoft.ContainerInstance/containerGroups/read", origin: "User" }],
};

const LOGS: Logs = { content: "log content" };

const BASE = "https://management.azure.com";
const GROUPS_PATH =
  "/subscriptions/sub/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups";
const GROUP_PATH = `${GROUPS_PATH}/mycontainers`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.ContainerInstance/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs",
    ]);
    expect(new Set(keys).size).toBe(7);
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
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/providers/Microsoft.ContainerInstance/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("containerGroupsList requests the subscription scope", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = createClient({ fetch });
    const result = await client.containerGroupsList({ subscriptionId: "sub" });
    expect(result.value?.[0]?.name).toBe("mycontainers");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.ContainerInstance/containerGroups"
    );
  });

  test("containerGroupsListByResourceGroup encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = new OrchidClient({ fetch });
    await client.containerGroupsListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "demo group" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/demo%20group/providers/Microsoft.ContainerInstance/containerGroups"
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2017-10-01-preview");
  });

  test("containerGroupsGet sends the bearer token and returns the group", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.containerGroupsGet({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "mycontainers",
    });
    expect(result.properties.osType).toBe("Linux");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GROUP_PATH);
  });

  test("containerGroupsCreateOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.containerGroupsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "mycontainers",
      containerGroup: GROUP,
    });
    expect(result.name).toBe("mycontainers");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GROUP);
  });

  test("containerGroupsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.containerGroupsDelete({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "mycontainers",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("containerLogsList forwards the tail query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGS));
    const client = new OrchidClient({ fetch });
    const result = await client.containerLogsList({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "mycontainers",
      containerName: "container1",
      tail: 10,
    });
    expect(result.content).toBe("log content");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${GROUP_PATH}/containers/container1/logs`);
    expect(url.searchParams.get("tail")).toBe("10");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.containerGroupsGet({ subscriptionId: "sub", resourceGroupName: "demo", containerGroupName: "mycontainers" })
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
      client.containerGroupsListByResourceGroup({ subscriptionId: "", resourceGroupName: "demo" })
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
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(7);
    expect(keys).toContain("GET /providers/Microsoft.ContainerInstance/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs"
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
    const invalid = await server.callTool("container_groups_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("container_groups_get", {
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "mycontainers",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("container_groups_create_or_update sends the body and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("container_groups_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "mycontainers",
      containerGroup: {
        location: "westus",
        properties: {
          osType: "Linux",
          containers: [
            { name: "mycontainers", properties: { image: "nginx", resources: { requests: { cpu: 1, memoryInGB: 1.5 } } } },
          ],
        },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GROUP));
    expect(calls[0]?.method).toBe("PUT");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.location).toBe("westus");
    expect(sent.properties.containers[0].properties.image).toBe("nginx");
    expect(server.listTools()).toHaveLength(7);
  });

  test("container_logs_list forwards tail and rejects a negative tail", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_logs_list");
    if (!tool) {
      throw new Error("container_logs_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "mycontainers",
      containerName: "container1",
      tail: 5,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOGS));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("tail")).toBe("5");
    const invalid = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "mycontainers",
      containerName: "container1",
      tail: -1,
    });
    expect(invalid.isError).toBe(true);
  });

  test("container_groups_delete serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("container_groups_delete", {
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "mycontainers",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
