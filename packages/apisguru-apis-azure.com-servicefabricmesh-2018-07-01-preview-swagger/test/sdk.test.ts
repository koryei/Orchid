import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceFabricMeshClient,
  createClient,
  type FetchLike,
  type MeshResource,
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
const RESOURCE_GROUP = "sbz_demo";
const APPLICATION = "helloWorldApp";
const NETWORK = "helloWorldNetwork";
const VOLUME = "sbzDemoVolume";
const SERVICE = "helloWorldService";
const REPLICA = "0";
const CODE_PACKAGE = "helloWorldCode";

const resource: MeshResource = {
  name: APPLICATION,
  location: "eastus",
  properties: { description: "SeaBreeze HelloWorld Application!" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.ServiceFabricMesh/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}/codePackages/{codePackageName}/logs",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ServiceFabricMeshClient", () => {
  test("listApplicationsBySubscription targets the management host with api-version", async () => {
    const payload = { value: [{ name: APPLICATION }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ServiceFabricMeshClient({ fetch, token: "secret-token" });
    const result = await client.listApplicationsBySubscription(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ServiceFabricMesh/applications`);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("application create sends a JSON body and returns the resource", async () => {
    const created = { ...resource, id: "/subscriptions/x/applications/helloWorldApp" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createApplication(SUBSCRIPTION, RESOURCE_GROUP, APPLICATION, resource);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(resource);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceFabricMesh/applications/${APPLICATION}`
    );
  });

  test("network lifecycle: create, get, list, delete", async () => {
    const network = { name: NETWORK, location: "eastus", properties: { addressPrefix: "10.0.0.4/22" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? json({ value: [network] }) : json(network, call === 1 ? 201 : 200)
    );
    const client = createClient({ fetch });
    await expect(client.createNetwork(SUBSCRIPTION, RESOURCE_GROUP, NETWORK, network)).resolves.toEqual(network);
    await expect(client.getNetwork(SUBSCRIPTION, RESOURCE_GROUP, NETWORK)).resolves.toEqual(network);
    const list = await client.listNetworksByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(list.value?.[0]?.name).toBe(NETWORK);
    await expect(client.deleteNetwork(SUBSCRIPTION, RESOURCE_GROUP, NETWORK)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "GET", "DELETE"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceFabricMesh/networks/${NETWORK}`
    );
  });

  test("service, replica and container log helpers resolve nested paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? json({ content: "log line" }) : json({ name: "nested" })
    );
    const client = createClient({ fetch });
    await client.getService(SUBSCRIPTION, RESOURCE_GROUP, APPLICATION, SERVICE);
    await client.listReplicas(SUBSCRIPTION, RESOURCE_GROUP, APPLICATION, SERVICE);
    await client.getReplica(SUBSCRIPTION, RESOURCE_GROUP, APPLICATION, SERVICE, REPLICA);
    const logs = await client.getContainerLog(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      APPLICATION,
      SERVICE,
      REPLICA,
      CODE_PACKAGE,
      { tail: 50 }
    );
    expect(logs).toEqual({ content: "log line" });
    const logUrl = new URL(calls[3]?.url ?? "");
    expect(logUrl.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceFabricMesh/applications/${APPLICATION}/services/${SERVICE}/replicas/${REPLICA}/codePackages/${CODE_PACKAGE}/logs`
    );
    expect(logUrl.searchParams.get("tail")).toBe("50");
    expect(logUrl.searchParams.get("api-version")).toBe("2018-07-01-preview");
  });

  test("volume helpers and operations list round-trip", async () => {
    const volume = { name: VOLUME, location: "eastus", properties: { provider: "SFAzureFile" } };
    const operations = { value: [{ name: "Microsoft.ServiceFabricMesh/applications/read" }] };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 2 ? json(operations) : json(volume, 201)
    );
    const client = createClient({ fetch });
    await expect(client.createVolume(SUBSCRIPTION, RESOURCE_GROUP, VOLUME, volume)).resolves.toEqual(volume);
    await expect(client.listOperations()).resolves.toEqual(operations);
    await expect(client.deleteVolume(SUBSCRIPTION, RESOURCE_GROUP, VOLUME)).resolves.toBeUndefined();
    expect(calls[1]?.url).toContain("/providers/Microsoft.ServiceFabricMesh/operations");
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const operations = { value: [{ name: "read" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(operations)
    );
    const client = new ServiceFabricMeshClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(operations);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ServiceFabricMeshClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ServiceFabricMeshClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getApplication(SUBSCRIPTION, RESOURCE_GROUP, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ServiceFabricMeshClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new ServiceFabricMeshClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new ServiceFabricMeshClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("application_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ServiceFabricMeshClient({ fetch }));
    const invalid = await server.callTool("application_get", { subscriptionId: "", resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationName: APPLICATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("application_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(resource, 201));
    const server = createMcpServer(new ServiceFabricMeshClient({ fetch }));
    const result = await server.callTool("application_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationName: APPLICATION,
      body: resource,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(resource);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
