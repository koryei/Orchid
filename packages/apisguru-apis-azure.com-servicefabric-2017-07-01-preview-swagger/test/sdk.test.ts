import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceFabricClient,
  createClient,
  type Cluster,
  type ClusterUpdateParameters,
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
const RESOURCE_GROUP = "resRg";
const CLUSTER_NAME = "myCluster";
const CLUSTER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceFabric/clusters/${CLUSTER_NAME}`;
const CLUSTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";

const clusterBody: Cluster = {
  location: "eastus",
  properties: {
    managementEndpoint: "https://myCluster.eastus.cloudapp.azure.com:19080",
    nodeTypes: [
      {
        clientConnectionEndpointPort: 19000,
        httpGatewayEndpointPort: 19007,
        isPrimary: true,
        name: "nt1vm",
        vmInstanceCount: 5,
      },
    ],
  },
};

const storedCluster: Cluster = { ...clusterBody, id: CLUSTER_PATH, name: CLUSTER_NAME };

const EXPECTED_ENDPOINTS: readonly string[] = [
  "GET /providers/Microsoft.ServiceFabric/operations",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}",
  `DELETE ${CLUSTER_TEMPLATE}`,
  `GET ${CLUSTER_TEMPLATE}`,
  `PATCH ${CLUSTER_TEMPLATE}`,
  `PUT ${CLUSTER_TEMPLATE}`,
  "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(actual).toHaveLength(EXPECTED_ENDPOINTS.length);
    expect([...actual].sort()).toEqual([...EXPECTED_ENDPOINTS].sort());
    expect(new Set(actual).size).toBe(actual.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ServiceFabricClient", () => {
  test("listClusters targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [storedCluster], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ServiceFabricClient({ fetch, token: "secret-token" });
    const result = await client.listClusters(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ServiceFabric/clusters`);
    expect(url.searchParams.get("api-version")).toBe("2017-07-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createCluster sends a JSON body and returns the created cluster", async () => {
    const { fetch, calls } = mockFetch(() => json(storedCluster, 201));
    const client = createClient({ fetch });
    const result = await client.createCluster(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER_NAME, clusterBody);
    expect(result.name).toBe(CLUSTER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(clusterBody);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CLUSTER_PATH);
  });

  test("updateCluster patches and deleteCluster resolves without a payload", async () => {
    const patch: ClusterUpdateParameters = {
      properties: { reliabilityLevel: "Silver" },
      tags: { a: "b" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(storedCluster) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(client.updateCluster(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER_NAME, patch)).resolves.toMatchObject({
      name: CLUSTER_NAME,
    });
    await expect(client.deleteCluster(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(patch);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(CLUSTER_PATH);
  });

  test("cluster version lookups keep location, environment and version segments", async () => {
    const payload = { value: [{ name: "6.0.219.9494" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(
      client.getClusterVersionByEnvironment(SUBSCRIPTION, "eastus", "Windows", "6.0.219.9494")
    ).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ServiceFabric/locations/eastus/environments/Windows/clusterVersions/6.0.219.9494`
    );
  });

  test("listOperations and listClustersByResourceGroup hit their documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listOperations();
    await client.listClustersByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.ServiceFabric/operations");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceFabric/clusters`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(storedCluster)
    );
    const client = new ServiceFabricClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCluster(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER_NAME)).resolves.toEqual(storedCluster);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ServiceFabricClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ServiceFabricClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getCluster(SUBSCRIPTION, RESOURCE_GROUP, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ServiceFabricClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new ServiceFabricClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.ServiceFabric/clusters/read" }] }));
    const tools = createMcpTools(new ServiceFabricClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.ServiceFabric/clusters/read"}]}');
  });

  test("clusters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ServiceFabricClient({ fetch }));
    const invalid = await server.callTool("clusters_get", { subscriptionId: "", resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("clusters_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("clusters_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(storedCluster, 201));
    const server = createMcpServer(new ServiceFabricClient({ fetch }));
    const result = await server.callTool("clusters_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER_NAME,
      body: clusterBody,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(clusterBody);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
