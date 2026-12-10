import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface MockOptions {
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response;
}

function mockFetch(options: MockOptions): { fetch: FetchLike; calls: Recorded[] } {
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
    return options.handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const empty = (status = 204): Response => new Response(null, { status });

const SUB = "subid1";
const RG = "rg1";
const NAME = "clustername1";
const POOL = "agentpool1";

function clusterJson(): JsonObject {
  return { name: NAME, location: "eastus", type: "Microsoft.ContainerService/ManagedClusters" };
}

describe("SDK endpoint manifest", () => {
  test("covers all 21 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetAADProfile");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch({ handler: () => json({ value: [{ name: "op" }] }) });
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual({ value: [{ name: "op" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerService/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getManagedCluster encodes path parameters and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch({ handler: () => json(clusterJson()) });
    const client = createClient({ fetch, token: "tok-123" });
    const cluster = await client.getManagedCluster(SUB, RG, NAME);
    expect(cluster).toEqual(clusterJson());
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerService/managedClusters/${NAME}`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
  });

  test("createOrUpdateManagedCluster issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch({ handler: () => json(clusterJson(), 201) });
    const client = new OrchidClient({ fetch });
    const body: JsonObject = { location: "eastus", properties: { dnsPrefix: "dnsprefix1" } };
    const created = await client.createOrUpdateManagedCluster(SUB, RG, NAME, body);
    expect(created).toEqual(clusterJson());
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body as never);
  });

  test("deleteManagedCluster tolerates an empty 202 response", async () => {
    const { fetch, calls } = mockFetch({ handler: () => empty(202) });
    const client = new OrchidClient({ fetch });
    const result = await client.deleteManagedCluster(SUB, RG, NAME);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls).toHaveLength(1);
  });

  test("agent pool methods build nested resource paths", async () => {
    const { fetch, calls } = mockFetch({ handler: () => json({ name: POOL }) });
    const client = new OrchidClient({ fetch });
    await client.listAgentPools(SUB, RG, NAME);
    await client.getAgentPool(SUB, RG, NAME, POOL);
    await client.getAgentPoolUpgradeProfile(SUB, RG, NAME, POOL);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerService/managedClusters/${NAME}/agentPools`
    );
    expect(paths[1]).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerService/managedClusters/${NAME}/agentPools/${POOL}`
    );
    expect(paths[2]).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerService/managedClusters/${NAME}/agentPools/${POOL}/upgradeProfiles/default`
    );
  });

  test("credential endpoints use POST without a body", async () => {
    const { fetch, calls } = mockFetch({ handler: () => json({ kubeconfigs: [] }) });
    const client = new OrchidClient({ fetch });
    await client.listClusterAdminCredentials(SUB, RG, NAME);
    await client.listClusterMonitoringUserCredentials(SUB, RG, NAME);
    await client.listClusterUserCredentials(SUB, RG, NAME);
    await client.getAccessProfile(SUB, RG, NAME, "clusterUser");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST"]);
    expect(calls.map((call) => call.body)).toEqual([undefined, undefined, undefined, undefined]);
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith("/accessProfiles/clusterUser/listCredential")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch({
      handler: (_url, _init, call) =>
        call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(clusterJson()),
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getManagedCluster(SUB, RG, NAME)).resolves.toEqual(clusterJson());
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch({ handler: () => json({ message: "down" }, 503) });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch({ handler: () => json({ message: "unauthorized" }, 401) });
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getManagedCluster(SUB, RG, NAME)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch({ handler: () => new Response("{not-json", { status: 200 }) });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/operations")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/../../secrets")).toThrow("traversal blocked");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch({ handler: () => json({}) });
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listOperations()).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(21);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("cluster scoped tools require every path parameter", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "managed_clusters_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ subscriptionId: SUB }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, resourceName: NAME })
        .success
    ).toBe(true);
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch({ handler: () => json({ value: [] }) });
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[]}");
  });

  test("delete handler returns the empty object envelope for 204 responses", async () => {
    const { fetch } = mockFetch({ handler: () => empty(204) });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("managed_clusters_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch({ handler: () => json({ message: "bad" }, 403) });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("managed_clusters_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("managed_clusters_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch({ handler: () => json({}) });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
