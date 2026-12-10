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
    const body = typeof init?.body === "string" ? init.body : null;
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

const CLUSTER: ContainerService = {
  id: "/subscriptions/subid1/resourceGroups/rg1/providers/Microsoft.ContainerService/containerServices/acs1",
  location: "location1",
  name: "acs1",
  type: "Microsoft.ContainerService/ContainerServices",
  properties: {
    agentPoolProfiles: [
      { count: 3, dnsPrefix: "acs1-rg1-agent", name: "agentpool0", vmSize: "Standard_D2_v2" },
    ],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAA user@host" }] },
    },
    masterProfile: { count: 1, dnsPrefix: "acs1-rg1-mgmt" },
    orchestratorProfile: { orchestratorType: "DCOS" },
    provisioningState: "Succeeded",
  },
};

const LIST_RESULT: ContainerServiceListResult = {
  nextLink:
    "https://management.azure.com/subscriptions/subid1/providers/Microsoft.ContainerService/containerServices?page=2",
  value: [CLUSTER],
};

const NEW_CLUSTER_BODY: ContainerService = {
  location: "location1",
  properties: {
    agentPoolProfiles: [
      { count: 1, dnsPrefix: "acs2-rg1-agent", name: "agentpool0", vmSize: "Standard_A1" },
    ],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa BBBB user@host" }] },
    },
    masterProfile: { count: 3, dnsPrefix: "acs2-rg1-mgmt" },
    orchestratorProfile: { orchestratorType: "Kubernetes" },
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
    const result = await client.containerServicesList({ subscriptionId: "subid1" });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid1/providers/Microsoft.ContainerService/containerServices");
    expect(url.searchParams.get("api-version")).toBe("2017-01-31");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("containerServicesListByResourceGroup interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch });
    const result = await client.containerServicesListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg/1",
      apiVersion: "2017-01-31",
    });
    expect(result.value?.[0]?.name).toBe("acs1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.ContainerService/containerServices"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-01-31");
  });

  test("containerServicesGet uses GET on the service path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.containerServicesGet({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
    });
    expect(result).toEqual(CLUSTER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid1/resourceGroups/rg1/providers/Microsoft.ContainerService/containerServices/acs1"
    );
  });

  test("containerServicesCreateOrUpdate issues PUT with a JSON body", async () => {
    const created: ContainerService = { ...CLUSTER, name: "acs2", properties: NEW_CLUSTER_BODY.properties };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.containerServicesCreateOrUpdate({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      containerServiceName: "acs2",
      body: NEW_CLUSTER_BODY,
    });
    expect(result.name).toBe("acs2");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(NEW_CLUSTER_BODY);
  });

  test("containerServicesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.containerServicesDelete({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.containerServicesGet({ subscriptionId: "s", resourceGroupName: "rg", containerServiceName: "acs1" })
    ).resolves.toEqual(CLUSTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.containerServicesList({ subscriptionId: "s" }).catch((err: unknown) => err);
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
    await expect(client.containerServicesList({ subscriptionId: "s" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.containerServicesList({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/s/providers/Microsoft.ContainerService/containerServices")
    ).toThrow("Unsupported protocol");

    const plain = new OrchidClient();
    await expect(plain.containerServicesList({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    expect(plain.buildUrl("/subscriptions/s", { "api-version": undefined }).search).toBe("");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.containerServicesList({ subscriptionId: "s" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("blocks absolute paths and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => client.buildUrl("https://evil.test/x")).toThrow("Absolute URL paths are rejected (SSRF blocked)");
    expect(() => client.buildUrl("//evil.test/x")).toThrow("Absolute URL paths are rejected (SSRF blocked)");
    expect(() => client.buildUrl("ftp://example.test/x")).toThrow("Absolute URL paths are rejected (SSRF blocked)");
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
      client.containerServicesList({ subscriptionId: "s" }, { signal: controller.signal })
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
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_services_list");
    if (!tool) {
      throw new Error("container_services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(calls[0]?.method).toBe("GET");
  });

  test("container_services_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("container_services_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("container_services_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      containerServiceName: "acs1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("container_services_create_or_update forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("container_services_create_or_update", {
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
      body: NEW_CLUSTER_BODY,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(NEW_CLUSTER_BODY);
    const rejected = await server.callTool("container_services_create_or_update", {
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
      body: { properties: { agentPoolProfiles: [] } },
    });
    expect(rejected.isError).toBe(true);
    expect(rejected.content[0]?.text).toContain("Invalid input");
  });

  test("container_services_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_services_delete");
    if (!tool) {
      throw new Error("container_services_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("list_by_resource_group returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LIST_RESULT)).fetch }));
    const ok = await server.callTool("container_services_list_by_resource_group", {
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
