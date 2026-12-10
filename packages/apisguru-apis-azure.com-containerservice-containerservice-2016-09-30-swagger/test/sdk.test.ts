import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerServiceClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type ContainerService,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "my-rg";
const SERVICE_NAME = "my-cluster";

const service: ContainerService = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/containerServices/${SERVICE_NAME}`,
  name: SERVICE_NAME,
  type: "Microsoft.ContainerService/containerServices",
  location: "westus",
  properties: {
    provisioningState: "Succeeded",
    orchestratorProfile: { orchestratorType: "Kubernetes" },
    masterProfile: { dnsPrefix: "master", count: 1, fqdn: "master.westus.cloudapp.azure.com" },
    agentPoolProfiles: [
      { name: "agentpool", dnsPrefix: "agent", count: 2, vmSize: "Standard_D2_v2" },
    ],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAA test" }] },
    },
  },
};

const createBody: ContainerService = {
  location: "westus",
  tags: { env: "test" },
  properties: {
    orchestratorProfile: { orchestratorType: "Swarm" },
    masterProfile: { dnsPrefix: "master" },
    agentPoolProfiles: [
      { name: "agentpool", dnsPrefix: "agent", count: 1, vmSize: "Standard_A1" },
    ],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAA test" }] },
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}`,
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/a/{b}/c/{d}", { b: "x y", d: "z" })).toBe("/a/x%20y/c/z");
    expect(() => fillPath("/a/{b}", {})).toThrow("Missing path parameter: b");
  });
});

describe("ContainerServiceClient", () => {
  test("listContainerServices sends api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [service] }));
    const client = new ContainerServiceClient({ fetch, accessToken: "token-123" });
    const result = await client.listContainerServices({ subscriptionId: SUBSCRIPTION });
    expect(result.value?.[0]?.name).toBe(SERVICE_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ContainerService/containerServices`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-09-30");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listContainerServicesByResourceGroup encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION, apiVersion: "2016-09-30" });
    const result = await client.listContainerServicesByResourceGroup({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg with space",
    });
    expect(result).toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20with%20space/providers/Microsoft.ContainerService/containerServices`
    );
  });

  test("getContainerService returns the decoded resource", async () => {
    const { fetch, calls } = mockFetch(() => json(service));
    const client = new ContainerServiceClient({ fetch });
    const result = await client.getContainerService({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      containerServiceName: SERVICE_NAME,
    });
    expect(result.properties?.orchestratorProfile?.orchestratorType).toBe("Kubernetes");
    expect(calls[0]?.url).toContain(`/containerServices/${SERVICE_NAME}?api-version=2016-09-30`);
  });

  test("createOrUpdateContainerService sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(service, 201));
    const client = new ContainerServiceClient({ fetch });
    const result = await client.createOrUpdateContainerService(
      {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        containerServiceName: SERVICE_NAME,
      },
      createBody
    );
    expect(result.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(createBody);
  });

  test("deleteContainerService resolves on 202 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new ContainerServiceClient({ fetch });
    await expect(
      client.deleteContainerService({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        containerServiceName: SERVICE_NAME,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ContainerServiceClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listContainerServices({ subscriptionId: SUBSCRIPTION })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ContainerServiceClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listContainerServices({ subscriptionId: SUBSCRIPTION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "not found" }, 404));
    const client = new ContainerServiceClient({ fetch, maxRetries: 3 });
    await expect(
      client.getContainerService({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        containerServiceName: SERVICE_NAME,
      })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ContainerServiceClient({ fetch, maxRetries: 0 });
    await expect(client.listContainerServices({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ContainerServiceClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listContainerServices({ subscriptionId: SUBSCRIPTION }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing subscription ids", () => {
    const client = new ContainerServiceClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const noSub = new ContainerServiceClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => noSub.listContainerServices({ subscriptionId: "" })).toThrow(
      "subscriptionId is required"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const expected = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(expected);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_container_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(service));
    const tools = createMcpTools(new ContainerServiceClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_container_service");
    if (!tool) {
      throw new Error("get_container_service tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      containerServiceName: SERVICE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(service);
  });

  test("create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ContainerServiceClient({ fetch }));
    const invalid = await server.callTool("create_or_update_container_service", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      containerServiceName: SERVICE_NAME,
      containerService: { location: "westus" },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("create_or_update_container_service", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      containerServiceName: SERVICE_NAME,
      containerService: createBody,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("delete handler returns an empty JSON result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new ContainerServiceClient({ fetch }));
    const result = await server.callTool("delete_container_service", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      containerServiceName: SERVICE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new ContainerServiceClient({ fetch: mockFetch(() => json([])).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
