import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const SUB = "subid1";
const RG = "rg1";
const CLUSTER = "clustername1";
const POOL = "agentpool1";

describe("SDK endpoint manifest", () => {
  test("covers all 17 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain(`GET /providers/Microsoft.ContainerService/operations`);
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations endpoint with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.ContainerService" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerService/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listManagedClusters uses the client subscription and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: CLUSTER }], nextLink: "next" }));
    const client = createClient({ fetch, subscriptionId: SUB, token: "token-1" });
    const result = await client.listManagedClusters();
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.ContainerService/managedClusters`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("agent pool CRUD sends path params, JSON body and correct methods", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POOL }));
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, managedClusterName: CLUSTER, agentPoolName: POOL };

    await client.getAgentPool(params);
    await client.createOrUpdateAgentPool(params, { properties: { count: 3 } });
    await client.deleteAgentPool(params);

    expect(calls.map((c) => c.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerService/managedClusters/${CLUSTER}/agentPools/${POOL}`
    );
    expect(calls[1]?.body).toBe(JSON.stringify({ properties: { count: 3 } }));
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("managed cluster patch and credential posts use the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ kubeconfigs: [{ name: "cred", value: "v" }] }));
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, resourceName: CLUSTER };

    await client.updateManagedClusterTags(params, { tags: { env: "test" } });
    const creds = await client.listClusterAdminCredentials(params);
    await client.getAccessProfile({ ...params, roleName: "clusterUser" });
    await client.getUpgradeProfile(params);

    expect(creds.kubeconfigs?.[0]?.name).toBe("cred");
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "POST", "POST", "GET"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerService/managedClusters/${CLUSTER}/accessProfiles/clusterUser/listCredential`
    );
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith("/upgradeProfiles/default")).toBe(true);
  });

  test("long-running reset operations accept empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, resourceName: CLUSTER };
    await client.resetAADProfile(params, { clientAppID: "a", serverAppID: "b" });
    await client.resetServicePrincipalProfile(params, { clientId: "c" });
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST"]);
    expect(calls[0]?.body).toBe(JSON.stringify({ clientAppID: "a", serverAppID: "b" }));
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("requires every path parameter and rejects unsupported protocols", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getManagedCluster({ resourceGroupName: RG, resourceName: CLUSTER })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/operations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(17);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(17);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("managed_clusters_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("managed_clusters_get", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("managed_clusters_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: CLUSTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
