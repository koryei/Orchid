import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Cluster,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "resRg";
const CLUSTER = "myCluster";

const clusterFixture: Cluster = {
  id: `/subscriptions/${SUB}/resourcegroups/${RG}/providers/Microsoft.ServiceFabric/clusters/${CLUSTER}`,
  name: CLUSTER,
  type: "Microsoft.ServiceFabric/clusters",
  location: "eastus",
  properties: { managementEndpoint: "https://myCluster.eastus.cloudapp.azure.com:19080" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.ServiceFabric/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations endpoint with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.ServiceFabric/clusters/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.ServiceFabric/clusters/read");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ServiceFabric/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
  });

  test("clustersGet interpolates subscription, resource group and cluster name", async () => {
    const { fetch, calls } = mockFetch(() => json(clusterFixture));
    const client = createClient({ fetch, accessToken: "token-value" });
    const cluster = await client.clustersGet(SUB, RG, CLUSTER);
    expect(cluster.name).toBe(CLUSTER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ServiceFabric/clusters/${CLUSTER}`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("clustersCreate sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(clusterFixture, 202));
    const client = new OrchidClient({ fetch });
    const created = await client.clustersCreate(SUB, RG, CLUSTER, clusterFixture);
    expect(created.location).toBe("eastus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(clusterFixture);
  });

  test("clustersUpdate patches with the update payload", async () => {
    const { fetch, calls } = mockFetch(() => json(clusterFixture));
    const client = new OrchidClient({ fetch });
    await client.clustersUpdate(SUB, RG, CLUSTER, { tags: { a: "b" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("clustersDelete resolves for a 200 response with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.clustersDelete(SUB, RG, CLUSTER)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("clustersListByResourceGroup uses the lowercase resourcegroups segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [clusterFixture], nextLink: "" }));
    const client = new OrchidClient({ fetch });
    const list = await client.clustersListByResourceGroup(SUB, RG);
    expect(list.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/${RG}/providers/Microsoft.ServiceFabric/clusters`
    );
  });

  test("cluster version lookup forwards environment and version path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "6.1.480.9494" }] }));
    const client = new OrchidClient({ fetch });
    const byEnvironment = await client.clusterVersionsListByEnvironment(SUB, "eastus", "Windows");
    const single = await client.clusterVersionsGetByEnvironment(SUB, "eastus", "Linux", "6.1.187.1");
    const byLocation = await client.clusterVersionsList(SUB, "eastus");
    const one = await client.clusterVersionsGet(SUB, "eastus", "6.1.480.9494");
    expect(byEnvironment.value).toHaveLength(1);
    expect(single.value).toHaveLength(1);
    expect(byLocation.value).toHaveLength(1);
    expect(one.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.ServiceFabric/locations/eastus/environments/Windows/clusterVersions`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.ServiceFabric/locations/eastus/environments/Linux/clusterVersions/6.1.187.1`
    );
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.ServiceFabric/locations/eastus/clusterVersions/6.1.480.9494`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.clustersList(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.clustersList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.clustersGet(SUB, RG, CLUSTER)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.clustersList(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ServiceFabric/operations")).toThrow("Unsupported protocol");
    const safeClient = new OrchidClient();
    expect(() =>
      safeClient.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters", {
        subscriptionId: "../../secrets",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("requires every path parameter present in the template", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("clusters_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(clusterFixture));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "clusters_get");
    if (!tool) {
      throw new Error("clusters_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, clusterName: CLUSTER });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(clusterFixture);
  });

  test("clusters_delete handler returns an empty object for a 204 response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("clusters_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      clusterName: CLUSTER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("clusters_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("clusters_list", { subscriptionId: SUB });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
