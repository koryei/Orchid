import { describe, expect, test } from "bun:test";
import { ApiError, GkeOnPremClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";
import { pathParamsOf } from "../src/endpoints";

interface Captured {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function mockFetch(
  responder: (captured: Captured) => Response | Promise<Response>
): { fetch: typeof globalThis.fetch; calls: Captured[] } {
  const calls: Captured[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    const headers = new Headers(init?.headers);
    const captured: Captured = {
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(captured);
    return responder(captured);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("SDK_ENDPOINTS manifest", () => {
  test("covers every operation with unique method/path keys", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(30);
    const deleteEntry = SDK_ENDPOINTS.find((entry) => entry.operationId.endsWith("vmwareNodePools.delete"));
    expect(deleteEntry).toBeDefined();
    expect(deleteEntry?.method).toBe("DELETE");
    expect(deleteEntry?.path).toBe("/v1/{name}");
  });

  test("pathParamsOf extracts template parameter names", () => {
    expect(pathParamsOf("/v1/{parent}/vmwareClusters:enroll")).toEqual(["parent"]);
    expect(pathParamsOf("/v1/{resource}:setIamPolicy")).toEqual(["resource"]);
    expect(pathParamsOf("/v1/static")).toEqual([]);
  });
});

describe("GkeOnPremClient", () => {
  test("sends GET to the default server with auth and query parameters", async () => {
    const mock = mockFetch(() => jsonResponse({ locations: [{ locationId: "us-east1" }] }));
    const client = new GkeOnPremClient({ accessToken: "secret-token", fetch: mock.fetch });
    const result = await client.listLocations("projects/demo", { query: { pageSize: 10 } });

    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://gkeonprem.googleapis.com/v1/projects/demo/locations?pageSize=10");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(result).toEqual({ locations: [{ locationId: "us-east1" }] });
  });

  test("sends POST with a JSON body for cluster creation", async () => {
    const mock = mockFetch(() => jsonResponse({ name: "operations/op-1", done: false }));
    const client = new GkeOnPremClient({ fetch: mock.fetch });
    const op = await client.createVmwareCluster("projects/demo/locations/us-east1", {
      query: { vmwareClusterId: "cluster-a", validateOnly: true },
      body: { adminClusterMembership: "projects/demo/locations/global/memberships/admin" },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://gkeonprem.googleapis.com/v1/projects/demo/locations/us-east1/vmwareClusters?vmwareClusterId=cluster-a&validateOnly=true"
    );
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      adminClusterMembership: "projects/demo/locations/global/memberships/admin",
    });
    expect(op).toEqual({ name: "operations/op-1", done: false });
  });

  test("retries 429 with Retry-After then succeeds", async () => {
    let attempt = 0;
    const mock = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("{}", { status: 429, headers: { "Retry-After": "0" } });
      }
      return jsonResponse({ name: "projects/demo/locations/us-east1/vmwareClusters/c" });
    });
    const client = new GkeOnPremClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const cluster = await client.listVmwareClusters("projects/demo/locations/us-east1");

    expect(mock.calls).toHaveLength(2);
    expect(cluster).toEqual({ name: "projects/demo/locations/us-east1/vmwareClusters/c" });
  });

  test("throws ApiError on a non-retryable failure", async () => {
    const mock = mockFetch(() => jsonResponse({ error: { code: 404, message: "not found" } }, 404));
    const client = new GkeOnPremClient({ fetch: mock.fetch });
    const failure = client.getOperation("projects/demo/locations/us-east1/operations/op-1");

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 404 });
  });

  test("rejects traversal, control characters and missing parameters before fetching", () => {
    const mock = mockFetch(() => jsonResponse({}));
    const client = new GkeOnPremClient({ fetch: mock.fetch });

    expect(() => client.buildUrl("/v1/{name}", { name: "../../etc/passwd" })).toThrow(/Unsafe path/);
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow(/Missing required path parameter/);
    expect(() => client.buildUrl("/v1/{name}", { name: "a\r\nb" })).toThrow(/Unsafe path/);
    expect(() => client.buildUrl("/v1/{name}", { name: "projects/../secrets" })).toThrow(/Unsafe path/);
    expect(() => client.buildUrl("/v1/{name}", { name: "projects%2F..%2Fsecrets" })).toThrow(/Unsafe path/);
    expect(() => client.buildUrl("/v1/{name}", { name: "projects//demo" })).toThrow(/Unsafe path/);
    expect(mock.calls).toHaveLength(0);
  });

  test("keeps hierarchical resource names intact", () => {
    const client = new GkeOnPremClient({ fetch: mockFetch(() => jsonResponse({})).fetch });
    const url = client.buildUrl("/v1/{name}/locations", {
      name: "projects/demo/locations/us-east1",
    });
    expect(url.pathname).toBe("/v1/projects/demo/locations/us-east1/locations");
  });

  test("call() dispatches by operation id", async () => {
    const mock = mockFetch(() => jsonResponse({ permissions: ["gkeonprem.clusters.get"] }));
    const client = new GkeOnPremClient({ fetch: mock.fetch });
    const result = await client.call(
      "gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.testIamPermissions",
      {
        path: { resource: "projects/demo/locations/us-east1/vmwareClusters/c" },
        body: { permissions: ["gkeonprem.clusters.get"] },
      }
    );

    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.url).toBe(
      "https://gkeonprem.googleapis.com/v1/projects/demo/locations/us-east1/vmwareClusters/c:testIamPermissions"
    );
    expect(result).toEqual({ permissions: ["gkeonprem.clusters.get"] });
  });
});

describe("MCP tools", () => {
  test("exposes one tool per OpenAPI operation with strict schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: { name: "x" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ unexpected: 1 }).success).toBe(false);
    }
  });

  test("tool names are unique and derived from operation ids", () => {
    expect(toolNameFor("gkeonprem.projects.locations.bareMetalClusters.list")).toBe(
      "projects_locations_bare_metal_clusters_list"
    );
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("handler performs the HTTP call and returns text content", async () => {
    const mock = mockFetch(() => jsonResponse({ displayName: "Tokyo" }));
    const tools = createMcpTools(new GkeOnPremClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.operationId === "gkeonprem.projects.locations.list");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ path: { name: "projects/demo" } });

    expect(mock.calls[0]?.url).toBe("https://gkeonprem.googleapis.com/v1/projects/demo/locations");
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toBe(JSON.stringify({ displayName: "Tokyo" }));
  });

  test("handler reports schema errors and API errors without throwing", async () => {
    const mock = mockFetch(() => jsonResponse({ error: { code: 403 } }, 403));
    const server = createMcpServer(new GkeOnPremClient({ fetch: mock.fetch }));

    const invalid = await server.callTool("projects_locations_list", { path: { name: "bad name!" } });
    expect(invalid.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);

    const traversal = await server.callTool("projects_locations_list", {
      path: { name: "projects/../../secrets" },
    });
    expect(traversal.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);

    const failed = await server.callTool("projects_locations_list", { path: { name: "projects/demo" } });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("no_such_tool", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
