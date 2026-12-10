import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  AVAILABLE_OPERATIONS,
  CLUSTER,
  CLUSTER_CREDENTIALS,
  CLUSTER_LIST,
  CLUSTER_NAME,
  CLUSTER_PATH,
  LOCATION,
  RESOURCE_GROUP,
  SUB_ID,
  UPDATES_AVAILABLE,
  UPDATE_SYSTEM_SERVICES,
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
const PROVIDER_PATH = "/providers/Microsoft.MachineLearningCompute/operations";
const SUBSCRIPTION_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.MachineLearningCompute/operationalizationClusters`;
const RESOURCE_GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearningCompute/operationalizationClusters`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${PROVIDER_PATH}`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningCompute/operationalizationClusters`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/checkSystemServicesUpdatesAvailable`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/listKeys`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/updateSystemServices`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(10);
  });
});

describe("OrchidClient", () => {
  test("listAvailableOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE_OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAvailableOperations();
    expect(result).toEqual(AVAILABLE_OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(PROVIDER_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listBySubscriptionId forwards the $skiptoken continuation query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listBySubscriptionId({ skiptoken: "page-2" });
    expect(result.nextLink).toBe(CLUSTER_LIST.nextLink);
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(calls[0]?.url.searchParams.get("$skiptoken")).toBe("page-2");
  });

  test("listByResourceGroup scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listByResourceGroup(RESOURCE_GROUP);
    expect(result.value?.[0]?.name).toBe(CLUSTER_NAME);
    expect(calls[0]?.url.pathname).toBe(RESOURCE_GROUP_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
  });

  test("get interpolates resource group and cluster name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.get(CLUSTER_PARAMS);
    expect(result.location).toBe(LOCATION);
    expect(result.properties?.clusterType).toBe("ACS");
    expect(calls[0]?.url.pathname).toBe(CLUSTER_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends the PUT body as JSON and accepts 201", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdate(CLUSTER_PARAMS, {
      location: LOCATION,
      properties: { clusterType: "ACS" },
    });
    expect(created.name).toBe(CLUSTER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: LOCATION, properties: { clusterType: "ACS" } });
  });

  test("update uses PATCH and delete tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.update(CLUSTER_PARAMS, { tags: { key1: "value1" } });
    expect(updated.tags).toEqual({ key1: "alpha" });
    const deleted = await client.deleteCluster(CLUSTER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("deleteCluster forwards the deleteAll flag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.deleteCluster(CLUSTER_PARAMS, { deleteAll: true });
    expect(calls[0]?.url.pathname).toBe(CLUSTER_PATH);
    expect(calls[0]?.url.searchParams.get("deleteAll")).toBe("true");
  });

  test("checkSystemServicesUpdatesAvailable posts to its sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json(UPDATES_AVAILABLE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkSystemServicesUpdatesAvailable(CLUSTER_PARAMS);
    expect(result.updatesAvailable).toBe("Yes");
    expect(calls[0]?.url.pathname).toBe(`${CLUSTER_PATH}/checkSystemServicesUpdatesAvailable`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("listKeys and updateSystemServices read their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listKeys") ? json(CLUSTER_CREDENTIALS) : json(UPDATE_SYSTEM_SERVICES, 202)
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const keys = await client.listKeys(CLUSTER_PARAMS);
    expect(keys.containerRegistry?.loginServer).toBe("mycluster.example.io");
    const update = await client.updateSystemServices(CLUSTER_PARAMS);
    expect(update.updateStatus).toBe("Succeeded");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CLUSTER_PATH}/listKeys`,
      `${CLUSTER_PATH}/updateSystemServices`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(CLUSTER_PARAMS)).resolves.toEqual(CLUSTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBySubscriptionId().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound", message: "missing" } }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.get(CLUSTER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAvailableOperations()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAvailableOperations({ signal: controller.signal })).rejects.toThrow("aborted");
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
    await client.get(CLUSTER_PARAMS);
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

  test("list_available_operations handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(AVAILABLE_OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "machine_learning_compute_list_available_operations");
    if (!tool) {
      throw new Error("list available operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(AVAILABLE_OPERATIONS));
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound", message: "missing" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("operationalization_clusters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: "AB",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("operationalization_clusters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CLUSTER)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, clusterName: CLUSTER_NAME };
    const created = await server.callTool("operationalization_clusters_create_or_update", {
      ...base,
      cluster: { location: LOCATION, properties: { clusterType: "ACS" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CLUSTER_NAME);
    const updated = await server.callTool("operationalization_clusters_update", {
      ...base,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("operationalization_clusters_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("list, keys, updates and system service tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listKeys")) return json(CLUSTER_CREDENTIALS);
      if (url.pathname.endsWith("/checkSystemServicesUpdatesAvailable")) return json(UPDATES_AVAILABLE);
      if (url.pathname.endsWith("/updateSystemServices")) return json(UPDATE_SYSTEM_SERVICES);
      return json(CLUSTER_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, clusterName: CLUSTER_NAME };
    await server.callTool("operationalization_clusters_list_by_subscription_id", { subscriptionId: SUB_ID });
    await server.callTool("operationalization_clusters_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    const keys = await server.callTool("operationalization_clusters_list_keys", base);
    expect(keys.isError).toBeUndefined();
    const updates = await server.callTool("operationalization_clusters_check_system_services_updates_available", base);
    expect(updates.isError).toBeUndefined();
    const systemServices = await server.callTool("operationalization_clusters_update_system_services", base);
    expect(systemServices.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      SUBSCRIPTION_PATH,
      RESOURCE_GROUP_PATH,
      `${CLUSTER_PATH}/listKeys`,
      `${CLUSTER_PATH}/checkSystemServicesUpdatesAvailable`,
      `${CLUSTER_PATH}/updateSystemServices`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
