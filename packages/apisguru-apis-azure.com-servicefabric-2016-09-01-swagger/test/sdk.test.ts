import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CLUSTER,
  CLUSTER_LIST,
  CLUSTER_NAME,
  CLUSTER_PATH,
  CLUSTER_VERSION,
  LOCATION,
  OPERATIONS,
  RESOURCE_GROUP,
  SUB_ID,
  VERSION_DETAIL,
  VERSIONS_LIST,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const CLUSTER_PARAMS = { resourceGroupName: RESOURCE_GROUP, clusterName: CLUSTER_NAME } as const;
const SF_SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric";
const CLUSTER_TEMPLATE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.ServiceFabric/operations",
      `GET ${SF_SUB_BASE}/clusters`,
      `GET ${SF_SUB_BASE}/locations/{location}/clusterVersions`,
      `GET ${SF_SUB_BASE}/locations/{location}/clusterVersions/{clusterVersion}`,
      `GET ${SF_SUB_BASE}/locations/{location}/environments/{environment}/clusterVersions`,
      `GET ${SF_SUB_BASE}/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}`,
      `DELETE ${CLUSTER_TEMPLATE}`,
      `GET ${CLUSTER_TEMPLATE}`,
      `PATCH ${CLUSTER_TEMPLATE}`,
      `PUT ${CLUSTER_TEMPLATE}`,
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(11);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.ServiceFabric/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listClusters and listClustersByResourceGroup scope the listing", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const all = await client.listClusters();
    expect(all.value?.[0]?.name).toBe(CLUSTER_NAME);
    await client.listClustersByResourceGroup(RESOURCE_GROUP);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.ServiceFabric/clusters`,
      `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceFabric/clusters`,
    ]);
  });

  test("getCluster interpolates resource group and cluster name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getCluster(CLUSTER_PARAMS);
    expect(result.properties?.reliabilityLevel).toBe("Silver");
    expect(calls[0]?.url.pathname).toBe(CLUSTER_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createCluster sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createCluster(CLUSTER_PARAMS, {
      location: LOCATION,
      properties: { managementEndpoint: "https://x:19080", nodeTypes: [] },
    });
    expect(created.name).toBe(CLUSTER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: LOCATION,
      properties: { managementEndpoint: "https://x:19080", nodeTypes: [] },
    });
  });

  test("updateCluster uses PATCH and deleteCluster tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CLUSTER, 202)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateCluster(CLUSTER_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe("southcentralus");
    const deleted = await client.deleteCluster(CLUSTER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("cluster version readers hit the location-scoped paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(CLUSTER_VERSION) ? json(VERSION_DETAIL) : json(VERSIONS_LIST)
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const byLocation = await client.listClusterVersions(LOCATION);
    expect(byLocation.value).toHaveLength(1);
    await client.listClusterVersionsByVersion({ location: LOCATION, clusterVersion: CLUSTER_VERSION });
    await client.listClusterVersionsByEnvironment({ location: LOCATION, environment: "Windows" });
    const detail = await client.getClusterVersion({
      location: LOCATION,
      environment: "Windows",
      clusterVersion: CLUSTER_VERSION,
    });
    expect(detail.name).toBe(CLUSTER_VERSION);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.ServiceFabric/locations/${LOCATION}/clusterVersions`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.ServiceFabric/locations/${LOCATION}/clusterVersions/${CLUSTER_VERSION}`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.ServiceFabric/locations/${LOCATION}/environments/Windows/clusterVersions`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.ServiceFabric/locations/${LOCATION}/environments/Windows/clusterVersions/${CLUSTER_VERSION}`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCluster(CLUSTER_PARAMS)).resolves.toEqual(CLUSTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listClusters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getCluster(CLUSTER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/clusters")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listClusters({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getCluster(CLUSTER_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("clusters_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "clusters_list");
    if (!tool) {
      throw new Error("clusters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CLUSTER_LIST));
  });

  test("clusters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("clusters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER_NAME,
      extra: true,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("clusters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("clusters_create, clusters_update and clusters_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CLUSTER)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, clusterName: CLUSTER_NAME };
    const created = await server.callTool("clusters_create", {
      ...base,
      cluster: { location: LOCATION, properties: { managementEndpoint: "https://x:19080", nodeTypes: [] } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CLUSTER_NAME);
    const updated = await server.callTool("clusters_update", { ...base, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("clusters_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("version tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(CLUSTER_VERSION) ? json(VERSION_DETAIL) : json(VERSIONS_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    await server.callTool("cluster_versions_list", { subscriptionId: SUB_ID, location: LOCATION });
    await server.callTool("cluster_versions_list_by_environment", {
      subscriptionId: SUB_ID,
      location: LOCATION,
      environment: "Windows",
    });
    const detail = await server.callTool("cluster_versions_get", {
      subscriptionId: SUB_ID,
      location: LOCATION,
      environment: "Windows",
      clusterVersion: CLUSTER_VERSION,
    });
    expect(detail.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.ServiceFabric/locations/${LOCATION}/clusterVersions`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.ServiceFabric/locations/${LOCATION}/environments/Windows/clusterVersions`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.ServiceFabric/locations/${LOCATION}/environments/Windows/clusterVersions/${CLUSTER_VERSION}`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
