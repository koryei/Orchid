import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerInstanceClient,
  SDK_ENDPOINTS,
  createClient,
  type ContainerGroup,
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
const GROUP_NAME = "demo1";
const CONTAINER_NAME = "container1";

const sampleGroup: ContainerGroup = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerInstance/containerGroups/${GROUP_NAME}`,
  location: "WestUs",
  name: GROUP_NAME,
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
  },
  type: "Microsoft.ContainerInstance/containerGroups",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ContainerInstanceClient", () => {
  test("listContainerGroups targets the management host with api-version and auth headers", async () => {
    const payload = { value: [sampleGroup], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ContainerInstanceClient({ fetch, token: "secret-token" });
    await expect(client.listContainerGroups(SUBSCRIPTION)).resolves.toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ContainerInstance/containerGroups`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listContainerGroupsByResourceGroup builds the resource-group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await expect(
      client.listContainerGroupsByResourceGroup(SUBSCRIPTION, { resourceGroupName: RESOURCE_GROUP })
    ).resolves.toEqual({ value: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerInstance/containerGroups`
    );
  });

  test("getContainerGroup decodes the group and createOrUpdate sends a JSON body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleGroup) : json(sampleGroup, 201)
    );
    const client = new ContainerInstanceClient({ fetch });
    await expect(
      client.getContainerGroup(SUBSCRIPTION, RESOURCE_GROUP, GROUP_NAME)
    ).resolves.toEqual(sampleGroup);
    const created = await client.createOrUpdateContainerGroup(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      GROUP_NAME,
      sampleGroup
    );
    expect(created).toEqual(sampleGroup);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(sampleGroup);
  });

  test("deleteContainerGroup resolves on 204 and listContainerLogs forwards tail", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json({ content: "log content" })
    );
    const client = createClient({ fetch });
    await expect(
      client.deleteContainerGroup(SUBSCRIPTION, RESOURCE_GROUP, GROUP_NAME)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");

    const logs = await client.listContainerLogs(SUBSCRIPTION, {
      resourceGroupName: RESOURCE_GROUP,
      containerGroupName: GROUP_NAME,
      containerName: CONTAINER_NAME,
      tail: 10,
    });
    expect(logs).toEqual({ content: "log content" });
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerInstance/containerGroups/${GROUP_NAME}/containers/${CONTAINER_NAME}/logs`
    );
    expect(url.searchParams.get("tail")).toBe("10");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ content: "ok" })
    );
    const client = new ContainerInstanceClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listContainerLogs(SUBSCRIPTION, {
        resourceGroupName: RESOURCE_GROUP,
        containerGroupName: GROUP_NAME,
        containerName: CONTAINER_NAME,
      })
    ).resolves.toEqual({ content: "ok" });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ContainerInstanceClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listContainerGroups(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ContainerInstanceClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getContainerGroup(SUBSCRIPTION, "..", GROUP_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ContainerInstanceClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listContainerGroups(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new ContainerInstanceClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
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

  test("container_groups_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleGroup] }));
    const tools = createMcpTools(new ContainerInstanceClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_groups_list");
    if (!tool) {
      throw new Error("container_groups_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [sampleGroup] }));
  });

  test("container_groups_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ContainerInstanceClient({ fetch }));
    const invalid = await server.callTool("container_groups_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      containerGroupName: GROUP_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("container_groups_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      containerGroupName: GROUP_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("container_groups_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGroup));
    const server = createMcpServer(new ContainerInstanceClient({ fetch }));
    const result = await server.callTool("container_groups_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      containerGroupName: GROUP_NAME,
      body: sampleGroup,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleGroup);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
