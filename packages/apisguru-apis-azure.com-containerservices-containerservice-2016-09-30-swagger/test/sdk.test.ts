import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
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

const SAMPLE_SERVICE: ContainerService = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ContainerService/containerServices/cs-1",
  location: "westus",
  name: "cs-1",
  type: "Microsoft.ContainerService/ContainerServices",
  properties: {
    masterProfile: { count: 1, dnsPrefix: "master", fqdn: "master.westus.cloudapp.azure.com" },
    agentPoolProfiles: [
      { count: 2, dnsPrefix: "agent", name: "agentpool", vmSize: "Standard_D2", fqdn: "agent.westus.cloudapp.azure.com" },
    ],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAAB3Nza" }] },
    },
    orchestratorProfile: { orchestratorType: "Kubernetes" },
    provisioningState: "Succeeded",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listContainerServices hits the subscription scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SAMPLE_SERVICE] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.listContainerServices();
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.ContainerService/containerServices"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-09-30");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listContainerServicesByResourceGroup encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.listContainerServicesByResourceGroup("rg one");
    expect(result.value).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%20one/providers/Microsoft.ContainerService/containerServices"
    );
  });

  test("getContainerService sends the bearer token and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SERVICE));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", token: "token-abc" });
    const service = await client.getContainerService("rg-1", "cs-1");
    expect(service.name).toBe("cs-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ContainerService/containerServices/cs-1"
    );
  });

  test("createOrUpdateContainerService PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SERVICE, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const created = await client.createOrUpdateContainerService("rg-1", "cs-1", SAMPLE_SERVICE);
    expect(created.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}") as ContainerService;
    expect(sent.location).toBe("westus");
  });

  test("deleteContainerService resolves on 202 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await expect(client.deleteContainerService("rg-1", "cs-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listContainerServices()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listContainerServices().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 3 });
    await expect(client.getContainerService("rg-1", "cs-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.listContainerServices()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.listContainerServices({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin base URLs and missing subscription ids", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const noSub = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(noSub.listContainerServices()).rejects.toThrow("subscriptionId is required");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "sub-1",
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });
    await expect(client.listContainerServices()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(new Set(mcpKeys).size).toBe(mcpKeys.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("container_services_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SAMPLE_SERVICE] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "container_services_list");
    if (!tool) {
      throw new Error("container_services_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("cs-1");
    expect(calls).toHaveLength(1);
  });

  test("container_services_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("container_services_get", { resourceGroupName: "rg-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("container_services_get", {
      resourceGroupName: "rg-1",
      containerServiceName: "cs-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("container_services_create_or_update forwards a validated payload", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SERVICE, 200));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const result = await server.callTool("container_services_create_or_update", {
      resourceGroupName: "rg-1",
      containerServiceName: "cs-1",
      body: {
        location: "westus",
        properties: {
          masterProfile: { count: 1, dnsPrefix: "master" },
          agentPoolProfiles: [{ count: 2, dnsPrefix: "agent", name: "agentpool", vmSize: "Standard_D2" }],
          linuxProfile: {
            adminUsername: "azureuser",
            ssh: { publicKeys: [{ keyData: "ssh-rsa AAAAB3Nza" }] },
          },
          orchestratorProfile: { orchestratorType: "Swarm" },
        },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const badOrchestrator = await server.callTool("container_services_create_or_update", {
      resourceGroupName: "rg-1",
      containerServiceName: "cs-1",
      body: {
        location: "westus",
        properties: {
          masterProfile: { dnsPrefix: "master" },
          agentPoolProfiles: [{ count: 1, dnsPrefix: "a", name: "a", vmSize: "Standard_A0" }],
          linuxProfile: { adminUsername: "u", ssh: { publicKeys: [{ keyData: "k" }] } },
          orchestratorProfile: { orchestratorType: "Mesos" },
        },
      },
    });
    expect(badOrchestrator.isError).toBe(true);
  });

  test("container_services_delete confirms deletion", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const result = await server.callTool("container_services_delete", {
      resourceGroupName: "rg-1",
      containerServiceName: "cs-1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: "cs-1" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
