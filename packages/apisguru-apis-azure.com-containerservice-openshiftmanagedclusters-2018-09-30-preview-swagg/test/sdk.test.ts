import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OpenShiftManagedCluster,
  type OpenShiftManagedClusterListResult,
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

const SUB = "subid1";
const RG = "rg1";
const NAME = "clustername1";

const CLUSTER: OpenShiftManagedCluster = {
  id: `/subscriptions/${SUB}/resourcegroups/${RG}/providers/Microsoft.ContainerService/openShiftManagedClusters/${NAME}`,
  location: "location1",
  name: NAME,
  properties: {
    agentPoolProfiles: [
      { count: 2, name: "infra", osType: "Linux", role: "infra", subnetCidr: "10.0.0.0/24", vmSize: "Standard_D4s_v3" },
    ],
    fqdn: "clustername1.location1.cloudapp.azure.com",
    masterPoolProfile: { count: 3, subnetCidr: "10.0.0.0/24", vmSize: "Standard_D4s_v3" },
    networkProfile: { vnetCidr: "10.0.0.0/8" },
    openShiftVersion: "v3.10",
    provisioningState: "Succeeded",
    routerProfiles: [{ name: "default" }],
  },
  tags: { tier: "production" },
  type: "Microsoft.ContainerService/OpenShiftManagedClusters",
};

const CLUSTER_LIST: OpenShiftManagedClusterListResult = {
  value: [CLUSTER],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("list builds the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.list({ subscriptionId: SUB });
    expect(result).toEqual(CLUSTER_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.ContainerService/openShiftManagedClusters`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-09-30-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listByResourceGroup encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = createClient({ fetch });
    await client.listByResourceGroup({ subscriptionId: SUB, resourceGroupName: "rg one" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20one/providers/Microsoft.ContainerService/openShiftManagedClusters`
    );
  });

  test("get addresses a single cluster and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch });
    const result = await client.get({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      apiVersion: "2019-01-01",
    });
    expect(result.name).toBe(NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/resourceGroups/${RG}/providers/Microsoft.ContainerService/openShiftManagedClusters/${NAME}`)).toBe(
      true
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: CLUSTER,
    });
    expect(result.properties?.openShiftVersion).toBe("v3.10");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}") as OpenShiftManagedCluster;
    expect(sent.location).toBe("location1");
  });

  test("updateTags issues PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch });
    await client.updateTags({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: { tags: { tier: "testing" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tier: "testing" } });
  });

  test("delete tolerates an empty 202 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.delete({ subscriptionId: SUB, resourceGroupName: RG, resourceName: NAME });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls).toHaveLength(1);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(CLUSTER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list({ subscriptionId: SUB })).resolves.toEqual(CLUSTER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get({ subscriptionId: SUB, resourceGroupName: RG, resourceName: NAME })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.list({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    await expect(client.list({ subscriptionId: "" })).rejects.toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "a\r\nX-Evil: 1" },
    });
    await expect(client.list({ subscriptionId: SUB })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.list({ subscriptionId: SUB, signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "open_shift_managed_clusters_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CLUSTER_LIST));
  });

  test("get tool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { code: "Unauthorized", message: "unauthorized" } }, 401)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("open_shift_managed_clusters_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("open_shift_managed_clusters_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(failure.content[0]?.text).toContain("unauthorized");
  });

  test("delete tool deletes and serialises the empty result, unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("open_shift_managed_clusters_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("create_or_update tool forwards the body and returns the cluster", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 200));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "open_shift_managed_clusters_create_or_update");
    if (!tool) {
      throw new Error("create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: { location: "location1", properties: { openShiftVersion: "v3.10" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(CLUSTER);
  });

  test("update_tags tool rejects an invalid tag map", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "open_shift_managed_clusters_update_tags");
    if (!tool) {
      throw new Error("update_tags tool missing");
    }
    const invalid = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: { tags: { tier: 5 } },
    });
    expect(invalid.isError).toBe(true);
  });
});
