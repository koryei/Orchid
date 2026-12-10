import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CLUSTER,
  CLUSTER_LIST,
  CLUSTER_NAME,
  CLUSTER_PARAMS,
  CLUSTER_PATH,
  CLUSTER_TEMPLATE,
  CREATE_BODY,
  PATCH_BODY,
  RG,
  RG_CLUSTERS_PATH,
  RG_CLUSTERS_TEMPLATE,
  SUB_CLUSTERS_PATH,
  SUB_CLUSTERS_TEMPLATE,
  SUB_ID,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(6);
    expect(keys).toContain(`GET ${SUB_CLUSTERS_TEMPLATE}`);
    expect(keys).toContain(`GET ${RG_CLUSTERS_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${CLUSTER_TEMPLATE}`);
    expect(keys).toContain(`GET ${CLUSTER_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${CLUSTER_TEMPLATE}`);
    expect(keys).toContain(`PUT ${CLUSTER_TEMPLATE}`);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(6);
    expect(ids.has("Clusters_List")).toBe(true);
    expect(ids.has("Clusters_CreateOrUpdate")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("clustersList hits the subscription path with api-version and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.clustersList({ subscriptionId: SUB_ID });
    expect(result.value).toHaveLength(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUB_CLUSTERS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-08-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("clustersListByResourceGroup interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = createClient({ fetch });
    const result = await client.clustersListByResourceGroup({ subscriptionId: SUB_ID, resourceGroupName: RG });
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls[0]?.url.pathname).toBe(RG_CLUSTERS_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("clustersGet returns the cluster and clustersDelete resolves undefined", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch });
    const cluster = await client.clustersGet(CLUSTER_PARAMS);
    expect(cluster.name).toBe(CLUSTER_NAME);
    expect(cluster.properties?.provisioningState).toBe("Succeeded");
    const deleted = await client.clustersDelete(CLUSTER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([CLUSTER_PATH, CLUSTER_PATH]);
  });

  test("clustersCreateOrUpdate uses PUT and clustersUpdate uses PATCH with JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.clustersCreateOrUpdate(CLUSTER_PARAMS, CREATE_BODY);
    expect(created.name).toBe(CLUSTER_NAME);
    await client.clustersUpdate(CLUSTER_PARAMS, PATCH_BODY);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(PATCH_BODY);
  });

  test("retries 429 honouring Retry-After and retries 503 until exhausted", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "429" } }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.clustersGet(CLUSTER_PARAMS)).resolves.toEqual(CLUSTER);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "503" } }, 503));
    const failing = new OrchidClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.clustersList({ subscriptionId: SUB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(down.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.clustersGet(CLUSTER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const lenient = new OrchidClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(lenient.clustersList({ subscriptionId: SUB_ID })).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(SUB_CLUSTERS_TEMPLATE, {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/clusters")).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(SUB_CLUSTERS_TEMPLATE)).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))).toEqual(
      new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("clusters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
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
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("clusters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      clusterName: "ab",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("clusters_get", CLUSTER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CLUSTER)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("clusters_create_or_update", {
      ...CLUSTER_PARAMS,
      body: CREATE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CLUSTER_NAME);
    const updated = await server.callTool("clusters_update", { ...CLUSTER_PARAMS, body: PATCH_BODY });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("clusters_delete", CLUSTER_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("unknown tools error and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
