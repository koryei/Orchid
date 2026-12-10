import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ContainerService,
  type ContainerServiceListResult,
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

const SERVICE: ContainerService = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.ContainerService/containerServices/acs1",
  location: "location1",
  name: "acs1",
  type: "Microsoft.ContainerService/ContainerServices",
  properties: {
    agentPoolProfiles: [
      { count: 3, dnsPrefix: "acs1-rg1-agent", name: "agentpool0", vmSize: "Standard_D2_v2" },
    ],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAAB3NzaC1yc2E user@host" }] },
    },
    masterProfile: { count: 1, dnsPrefix: "acs1-rg1-mgmt" },
    orchestratorProfile: { orchestratorType: "DCOS" },
    provisioningState: "Succeeded",
  },
};

const LIST_RESULT: ContainerServiceListResult = { value: [SERVICE] };

const CREATE_BODY: ContainerService = {
  location: "location1",
  properties: {
    agentPoolProfiles: [
      { count: 2, dnsPrefix: "acs1-agent", name: "agentpool0", vmSize: "Standard_D2_v2" },
    ],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAAB3NzaC1yc2E user@host" }] },
    },
    masterProfile: { count: 1, dnsPrefix: "acs1-mgmt" },
    orchestratorProfile: { orchestratorType: "Kubernetes" },
  },
};

const CREATED: ContainerService = {
  id: SERVICE.id,
  location: "location1",
  name: "acs1",
  type: SERVICE.type,
  properties: {
    agentPoolProfiles: CREATE_BODY.properties?.agentPoolProfiles ?? [],
    linuxProfile: CREATE_BODY.properties?.linuxProfile ?? {
      adminUsername: "azureuser",
      ssh: { publicKeys: [] },
    },
    masterProfile: { count: 1, dnsPrefix: "acs1-mgmt" },
    orchestratorProfile: { orchestratorType: "Kubernetes" },
    provisioningState: "Creating",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("containerServicesList hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.containerServicesList({ subscriptionId: "sub" });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.ContainerService/containerServices");
    expect(url.searchParams.get("api-version")).toBe("2017-01-31");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("containerServicesListByResourceGroup encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch });
    const result = await client.containerServicesListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      apiVersion: "2017-01-31",
    });
    expect(result).toEqual(LIST_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.ContainerService/containerServices"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-01-31");
  });

  test("containerServicesGet uses GET on the service path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.containerServicesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
    });
    expect(result).toEqual(SERVICE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.ContainerService/containerServices/acs1"
    );
  });

  test("containerServicesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.containerServicesCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
      body: CREATE_BODY,
    });
    expect(result.location).toBe("location1");
    expect(result.properties?.provisioningState).toBe("Creating");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(CREATE_BODY);
  });

  test("containerServicesDelete issues DELETE and tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.containerServicesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SERVICE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.containerServicesGet({
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        containerServiceName: "acs1",
      })
    ).resolves.toEqual(SERVICE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .containerServicesList({ subscriptionId: "sub" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.containerServicesList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.containerServicesList({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/sub/providers/Microsoft.ContainerService/containerServices")
    ).toThrow("Unsupported protocol");
    expect(() =>
      client.containerServicesGet({
        subscriptionId: "",
        resourceGroupName: "rg1",
        containerServiceName: "acs1",
      })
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
    await expect(
      client.containerServicesList({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("container_services_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_services_list");
    if (!tool) {
      throw new Error("container_services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("container_services_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("container_services_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("container_services_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("container_services_create_or_update sends the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("container_services_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
      body: CREATE_BODY,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CREATED));
    expect(calls[0]?.method).toBe("PUT");
    const rejected = await server.callTool("container_services_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
      body: { ...CREATE_BODY, unknownField: "nope" },
    });
    expect(rejected.isError).toBe(true);
    expect(rejected.content[0]?.text).toContain("Invalid input");
  });

  test("container_services_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_services_delete");
    if (!tool) {
      throw new Error("container_services_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listTools exposes every tool and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(LIST_RESULT)).fetch })
    );
    expect(server.listTools()).toHaveLength(5);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-containerservice-containerservice-2017-01-31-swagger"
    );
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
