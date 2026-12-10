import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type Cluster, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "subid";
const RESOURCE_GROUP = "rg1";
const CLUSTER_NAME = "cluster1";
const CLUSTERS_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/clusters";
const RESOURCE_GROUP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters";
const CLUSTER_TEMPLATE = `${RESOURCE_GROUP_TEMPLATE}/{clusterName}`;
const CLUSTER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HDInsight/clusters/${CLUSTER_NAME}`;
const CLUSTERS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.HDInsight/clusters`;

const CLUSTER: Cluster = {
  id: CLUSTER_PATH,
  name: CLUSTER_NAME,
  type: "Microsoft.HDInsight/clusters",
  location: "West US",
  tags: { key1: "val1" },
  properties: {
    clusterDefinition: { blueprint: "https://blueprints.azurehdinsight.net/hadoop.json", kind: "hadoop" },
    clusterState: "Running",
    clusterVersion: "3.5.1000.0",
    osType: "Linux",
    provisioningState: "Succeeded",
    tier: "Standard",
  },
};

const CLUSTER_LIST = { value: [CLUSTER] };
const GATEWAY_SETTINGS = {
  "restAuthCredential.isEnabled": "true",
  "restAuthCredential.password": "**********",
  "restAuthCredential.username": "hadoop",
};

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${CLUSTERS_TEMPLATE}`,
      `GET ${RESOURCE_GROUP_TEMPLATE}`,
      `DELETE ${CLUSTER_TEMPLATE}`,
      `GET ${CLUSTER_TEMPLATE}`,
      `PATCH ${CLUSTER_TEMPLATE}`,
      `PUT ${CLUSTER_TEMPLATE}`,
      `POST ${CLUSTER_TEMPLATE}/getGatewaySettings`,
      `POST ${CLUSTER_TEMPLATE}/roles/{roleName}/resize`,
      `POST ${CLUSTER_TEMPLATE}/rotatediskencryptionkey`,
      `POST ${CLUSTER_TEMPLATE}/updateGatewaySettings`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(10);
  });
});

describe("OrchidClient", () => {
  test("listClusters calls the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listClusters();
    expect(result).toEqual(CLUSTER_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(CLUSTERS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listClustersByResourceGroup scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listClustersByResourceGroup(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(result.value?.[0]?.name).toBe(CLUSTER_NAME);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HDInsight/clusters`
    );
  });

  test("getCluster interpolates the cluster name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getCluster(CLUSTER_PARAMS);
    expect(result.properties?.clusterState).toBe("Running");
    expect(calls[0]?.url.pathname).toBe(CLUSTER_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createCluster sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = { location: "West US", properties: { tier: "Standard" as const, osType: "Linux" as const } };
    const created = await client.createCluster(CLUSTER_PARAMS, body);
    expect(created.name).toBe(CLUSTER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateCluster uses PATCH and deleteCluster tolerates an empty 202", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateCluster(CLUSTER_PARAMS, { tags: { key2: "val2" } });
    expect(updated.location).toBe("West US");
    const deleted = await client.deleteCluster(CLUSTER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([CLUSTER_PATH, CLUSTER_PATH]);
  });

  test("getGatewaySettings posts to the gateway sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_SETTINGS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const settings = await client.getGatewaySettings(CLUSTER_PARAMS);
    expect(settings["restAuthCredential.username"]).toBe("hadoop");
    expect(calls[0]?.url.pathname).toBe(`${CLUSTER_PATH}/getGatewaySettings`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("resizeCluster targets the workernode role with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.resizeCluster({ ...CLUSTER_PARAMS, roleName: "workernode" }, { targetInstanceCount: 8 });
    expect(calls[0]?.url.pathname).toBe(`${CLUSTER_PATH}/roles/workernode/resize`);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ targetInstanceCount: 8 });
  });

  test("rotateDiskEncryptionKey and updateGatewaySettings post their bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.rotateDiskEncryptionKey(CLUSTER_PARAMS, { keyName: "key1", vaultUri: "https://vault.test" });
    await client.updateGatewaySettings(CLUSTER_PARAMS, {
      "restAuthCredential.isEnabled": true,
      "restAuthCredential.username": "hadoop",
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CLUSTER_PATH}/rotatediskencryptionkey`,
      `${CLUSTER_PATH}/updateGatewaySettings`,
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyName: "key1", vaultUri: "https://vault.test" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCluster(CLUSTER_PARAMS)).resolves.toEqual(CLUSTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listClusters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getCluster(CLUSTER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listClusters()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base urls", () => {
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

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Test": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listClusters()).rejects.toThrow("Invalid CRLF sequence in header value");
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
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 }));
    const invalid = await server.callTool("clusters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: "bad name!",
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
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json(CLUSTER)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, clusterName: CLUSTER_NAME };
    const created = await server.callTool("clusters_create", {
      ...base,
      cluster: { location: "West US", properties: { clusterDefinition: { kind: "hadoop" } } },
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

  test("gateway, resize and disk-encryption tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/getGatewaySettings") ? json(GATEWAY_SETTINGS) : new Response(null, { status: 202 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, clusterName: CLUSTER_NAME };
    const settings = await server.callTool("clusters_get_gateway_settings", base);
    expect(settings.isError).toBeUndefined();
    await server.callTool("clusters_resize", {
      ...base,
      roleName: "workernode",
      parameters: { targetInstanceCount: 6 },
    });
    await server.callTool("clusters_rotate_disk_encryption_key", {
      ...base,
      parameters: { keyName: "key1" },
    });
    await server.callTool("clusters_update_gateway_settings", {
      ...base,
      parameters: { "restAuthCredential.isEnabled": true },
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CLUSTER_PATH}/getGatewaySettings`,
      `${CLUSTER_PATH}/roles/workernode/resize`,
      `${CLUSTER_PATH}/rotatediskencryptionkey`,
      `${CLUSTER_PATH}/updateGatewaySettings`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
