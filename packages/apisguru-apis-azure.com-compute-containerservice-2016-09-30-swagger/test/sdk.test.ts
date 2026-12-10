import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerServiceClient,
  SDK_ENDPOINTS,
  createClient,
  type ContainerService,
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
const RESOURCE_GROUP = "rg-containers";
const SERVICE_NAME = "my-cluster";
const BASE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/containerServices/${SERVICE_NAME}`;

const cluster: ContainerService = {
  location: "westus",
  tags: { env: "test" },
  properties: {
    masterProfile: { count: 1, dnsPrefix: "master" },
    agentPoolProfiles: [{ name: "agentpool1", dnsPrefix: "agents", count: 1, vmSize: "Standard_D2" }],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAAB3Nza" }] },
    },
    orchestratorProfile: { orchestratorType: "Kubernetes" },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ContainerServiceClient", () => {
  test("listContainerServices targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [cluster], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ContainerServiceClient({ fetch, token: "secret-token" });
    const result = await client.listContainerServices(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ContainerService/containerServices`);
    expect(url.searchParams.get("api-version")).toBe("2016-09-30");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listContainerServicesByResourceGroup scopes the path to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await expect(client.listContainerServicesByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual({
      value: [],
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/containerServices`
    );
  });

  test("createOrUpdateContainerService sends a JSON body and returns the created service", async () => {
    const { fetch, calls } = mockFetch(() => json(cluster, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateContainerService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, cluster);
    expect(result).toEqual(cluster);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(cluster);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(BASE_PATH);
  });

  test("getContainerService and deleteContainerService resolve against the item path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(cluster) : new Response(null, { status: 202 })
    );
    const client = createClient({ fetch });
    await expect(client.getContainerService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME)).resolves.toEqual(cluster);
    await expect(client.deleteContainerService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(BASE_PATH);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ContainerServiceClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listContainerServices(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ContainerServiceClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getContainerService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ContainerServiceClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getContainerService(SUBSCRIPTION, RESOURCE_GROUP, "../../secrets")
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new ContainerServiceClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getContainerService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new ContainerServiceClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("container_services_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: SERVICE_NAME }] }));
    const tools = createMcpTools(new ContainerServiceClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_services_list");
    if (!tool) {
      throw new Error("container_services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"my-cluster\"}]}");
  });

  test("container_services_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ContainerServiceClient({ fetch }));
    const invalid = await server.callTool("container_services_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      containerServiceName: SERVICE_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("container_services_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      containerServiceName: SERVICE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("container_services_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(cluster, 201));
    const server = createMcpServer(new ContainerServiceClient({ fetch }));
    const result = await server.callTool("container_services_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      containerServiceName: SERVICE_NAME,
      body: cluster,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(cluster);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
