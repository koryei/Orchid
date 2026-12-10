import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OpenShiftManagedCluster,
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
    calls.push({
      url: url.toString(),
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

const CLUSTER: OpenShiftManagedCluster = {
  id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/openShiftManagedClusters/clustername1",
  name: "clustername1",
  type: "Microsoft.ContainerService/OpenShiftManagedClusters",
  location: "location1",
  tags: { tier: "production" },
  properties: {
    openShiftVersion: "v3.11",
    provisioningState: "Succeeded",
    clusterVersion: "osa.1",
  },
};

const SUB = "subid1";
const RG = "rg1";
const NAME = "clustername1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists clusters for a subscription with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CLUSTER], nextLink: undefined }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listOpenShiftManagedClusters(SUB);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.ContainerService/openShiftManagedClusters`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-09-30-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("lists by resource group and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByResourceGroup(SUB, "rg 1/a");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201%2Fa/providers/Microsoft.ContainerService/openShiftManagedClusters`
    );
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("gets a single cluster and sends no body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch });
    const cluster = await client.getOpenShiftManagedCluster(SUB, RG, NAME);
    expect(cluster.name).toBe("clustername1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/${NAME}`)).toBe(true);
  });

  test("creates or updates a cluster with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const client = new OrchidClient({ fetch });
    const body = {
      location: "location1",
      tags: { tier: "production" },
      properties: { openShiftVersion: "v3.11" },
    };
    const created = await client.createOrUpdateOpenShiftManagedCluster(SUB, RG, NAME, body);
    expect(created.location).toBe("location1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("patches tags only", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CLUSTER, tags: { archv3: "" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateOpenShiftManagedClusterTags(SUB, RG, NAME, { archv3: "" });
    expect(updated.tags).toEqual({ archv3: "" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { archv3: "" } });
  });

  test("deletes a cluster and reports the accepted status", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteOpenShiftManagedCluster(SUB, RG, NAME);
    expect(result.status).toBe(202);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOpenShiftManagedCluster(SUB, RG, NAME)).resolves.toEqual(CLUSTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const errorBody = { error: { code: "ServiceUnavailable", message: "down" } };
    const { fetch, calls } = mockFetch(() => json(errorBody, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOpenShiftManagedCluster(SUB, RG, NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(errorBody);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOpenShiftManagedClusters(SUB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOpenShiftManagedCluster(SUB, RG, NAME)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getOpenShiftManagedCluster(SUB, RG, NAME, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("rejects empty path parameters", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch });
    await expect(client.getOpenShiftManagedCluster("", RG, NAME)).rejects.toThrow(
      "Path parameter must not be empty"
    );
  });

  test("shares one in-flight token refresh across concurrent calls", async () => {
    let refreshes = 0;
    const tokenProvider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token";
    };
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, tokenProvider });
    await Promise.all([
      client.getOpenShiftManagedCluster(SUB, RG, NAME),
      client.getOpenShiftManagedCluster(SUB, RG, NAME),
      client.getOpenShiftManagedCluster(SUB, RG, NAME),
    ]);
    expect(refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer fresh-token")).toBe(true);
  });

  test("follows nextLink pagination", async () => {
    const next =
      "https://management.azure.com/subscriptions/subid1/providers/Microsoft.ContainerService/openShiftManagedClusters?page=2";
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2" ? json({ value: [CLUSTER] }) : json({ value: [], nextLink: next })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listAllOpenShiftManagedClusters(SUB);
    expect(all).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect([...MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)].sort()).toEqual(
      [...SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)].sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CLUSTER] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "open_shift_managed_clusters_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
  });

  test("create tool validates input and sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("open_shift_managed_clusters_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: { location: "location1" },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("open_shift_managed_clusters_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: { location: "location1", properties: { openShiftVersion: "v3.11" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("HTTP failures surface as tool error results", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("open_shift_managed_clusters_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete and update-tags tools are wired to the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CLUSTER)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("open_shift_managed_clusters_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}").status).toBe(204);
    const patched = await server.callTool("open_shift_managed_clusters_update_tags", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      tags: { tier: "testing" },
    });
    expect(patched.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
