import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerInstanceClient,
  SDK_ENDPOINTS,
  createClient,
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
const RESOURCE_GROUP = "demo";
const GROUP = "demo1";
const CONTAINER = "container1";
const GROUP_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerInstance/containerGroups/${GROUP}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual(
      [
        "GET /providers/Microsoft.ContainerInstance/operations",
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/cachedImages",
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/capabilities",
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups",
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/exec",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs",
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/restart",
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/start",
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/stop",
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/providers/Microsoft.ContainerInstance/serviceAssociationLinks/default",
      ].sort()
    );
    expect(SDK_ENDPOINTS).toHaveLength(16);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ContainerInstanceClient", () => {
  test("listOperations targets the management host with api-version and auth headers", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerInstance/containerGroups/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ContainerInstanceClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerInstance/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listLogs forwards the tail query parameter and decodes the log content", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: "log content" }));
    const client = createClient({ fetch });
    const logs = await client.listLogs(SUBSCRIPTION, RESOURCE_GROUP, GROUP, CONTAINER, { tail: 10 });
    expect(logs).toEqual({ content: "log content" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${GROUP_PATH}/containers/${CONTAINER}/logs`);
    expect(url.searchParams.get("tail")).toBe("10");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("createOrUpdateContainerGroup sends a JSON PUT body and updateContainerGroup patches tags", async () => {
    const group = { name: GROUP, location: "WestUs", properties: { osType: "Linux", containers: [] } };
    const { fetch, calls } = mockFetch(() => json(group));
    const client = new ContainerInstanceClient({ fetch });
    const created = await client.createOrUpdateContainerGroup(SUBSCRIPTION, RESOURCE_GROUP, GROUP, group);
    expect(created).toEqual(group);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(group);

    await client.updateContainerGroup(SUBSCRIPTION, RESOURCE_GROUP, GROUP, { tags: { tag1key: "tag1Value" } });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag1key: "tag1Value" } });
  });

  test("executeCommand posts the exec request and returns the websocket credentials", async () => {
    const execResponse = { password: "password", webSocketUri: "wss://web-socket-uri" };
    const { fetch, calls } = mockFetch(() => json(execResponse));
    const client = new ContainerInstanceClient({ fetch });
    const result = await client.executeCommand(SUBSCRIPTION, RESOURCE_GROUP, GROUP, CONTAINER, {
      command: "/bin/sh",
      terminalSize: { cols: 80, rows: 24 },
    });
    expect(result).toEqual(execResponse);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      command: "/bin/sh",
      terminalSize: { cols: 80, rows: 24 },
    });
  });

  test("lifecycle calls resolve on 204 and delete the service association link", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ContainerInstanceClient({ fetch });
    await expect(client.restartContainerGroup(SUBSCRIPTION, RESOURCE_GROUP, GROUP)).resolves.toBeUndefined();
    await expect(client.startContainerGroup(SUBSCRIPTION, RESOURCE_GROUP, GROUP)).resolves.toBeUndefined();
    await expect(client.stopContainerGroup(SUBSCRIPTION, RESOURCE_GROUP, GROUP)).resolves.toBeUndefined();
    await expect(client.deleteContainerGroup(SUBSCRIPTION, RESOURCE_GROUP, GROUP)).resolves.toBeUndefined();
    await expect(
      client.deleteServiceAssociationLink(SUBSCRIPTION, RESOURCE_GROUP, "vnet1", "subnet1")
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "DELETE", "DELETE"]);
    expect(new URL(calls[4]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks/vnet1/subnets/subnet1/providers/Microsoft.ContainerInstance/serviceAssociationLinks/default`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const usages = { value: [{ currentValue: 1, limit: 2000, unit: "Count" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(usages)
    );
    const client = new ContainerInstanceClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listUsages(SUBSCRIPTION, "westcentralus")).resolves.toEqual(usages);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ContainerInstanceClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listCachedImages(SUBSCRIPTION, "westcentralus").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new ContainerInstanceClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getContainerGroup(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ContainerInstanceClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new ContainerInstanceClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("container_groups_get handler executes the SDK call", async () => {
    const group = { name: GROUP, location: "WestUs" };
    const { fetch, calls } = mockFetch(() => json(group));
    const tools = createMcpTools(new ContainerInstanceClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_groups_get");
    if (!tool) {
      throw new Error("container_groups_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      containerGroupName: GROUP,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(group));
    expect(calls[0]?.method).toBe("GET");
  });

  test("container_execute_command validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ContainerInstanceClient({ fetch }));
    const invalid = await server.callTool("container_execute_command", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      containerGroupName: GROUP,
      containerName: CONTAINER,
      body: {},
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("container_execute_command", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      containerGroupName: GROUP,
      containerName: CONTAINER,
      body: { command: "ls" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("container_groups_delete tool resolves and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new ContainerInstanceClient({ fetch }));
    const result = await server.callTool("container_groups_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      containerGroupName: GROUP,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
