import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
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

const SUB = "12345678-1234-1234-1234-123456789098";
const RG = "kustorptest";
const CLUSTER = "KustoClusterRPTest4";
const DB = "KustoDatabase8";
const CLUSTER_PREFIX = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(45);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(45);
    expect(keys).toContain("GET /providers/Microsoft.Kusto/operations");
    expect(keys).toContain(`POST ${CLUSTER_PREFIX}/start`);
    expect(keys).toContain(`GET ${CLUSTER_PREFIX}/databases/{databaseName}/dataConnections/{dataConnectionName}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Kusto/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-11-09");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("clustersGet interpolates scope parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CLUSTER, location: "westus" }));
    const client = createClient({ fetch, authToken: "Bearer test-token" });
    const cluster = await client.clustersGet({ subscriptionId: SUB, resourceGroupName: RG, clusterName: CLUSTER });
    expect(cluster.name).toBe(CLUSTER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Kusto/clusters/${CLUSTER}`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("clustersCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CLUSTER }, 201));
    const client = new OrchidClient({ fetch });
    const payload = { location: "westus", sku: { name: "Standard_L8s", tier: "Standard" } };
    const created = await client.clustersCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      clusterName: CLUSTER,
      body: payload,
    });
    expect(created.name).toBe(CLUSTER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("databasesUpdate uses PATCH on the database path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DB, kind: "ReadWrite" }));
    const client = new OrchidClient({ fetch });
    await client.databasesUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      clusterName: CLUSTER,
      databaseName: DB,
      body: { kind: "ReadWrite", properties: { softDeletePeriod: "P1D" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Kusto/clusters/${CLUSTER}/databases/${DB}`
    );
  });

  test("dataConnectionsCreateOrUpdate covers nested data connection scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "DataConnections8", kind: "EventHub" }));
    const client = new OrchidClient({ fetch });
    await client.dataConnectionsCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      clusterName: CLUSTER,
      databaseName: DB,
      dataConnectionName: "DataConnections8",
      body: { kind: "EventHub", properties: { consumerGroup: "testConsumerGroup1" } },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/databases/${DB}/dataConnections/DataConnections8`)).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("clustersDelete resolves 204 No Content to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.clustersDelete({ subscriptionId: SUB, resourceGroupName: RG, clusterName: CLUSTER })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.clustersList({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .clustersStart({ subscriptionId: SUB, resourceGroupName: RG, clusterName: CLUSTER })
      .catch((err: unknown) => err);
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
    await expect(client.clustersList({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.clustersListSkus({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.clustersList({ subscriptionId: SUB, signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Kusto/operations")).toThrow("Unsupported protocol");
    const safeClient = new OrchidClient();
    expect(() =>
      safeClient.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters", {
        subscriptionId: "../evil",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => safeClient.buildUrl("/subscriptions/{subscriptionId}/x", {})).toThrow(
      "Missing required path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(45);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(45);
    expect(keys.has("GET /providers/Microsoft.Kusto/operations")).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("clusters_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CLUSTER }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "clusters_get");
    if (!tool) {
      throw new Error("clusters_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, clusterName: CLUSTER });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: CLUSTER });
    expect(calls).toHaveLength(1);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("clusters_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("clusters_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      clusterName: CLUSTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(45);
  });
});
