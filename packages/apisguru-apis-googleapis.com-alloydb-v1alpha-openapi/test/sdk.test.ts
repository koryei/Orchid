import { describe, expect, test } from "bun:test";
import {
  AlloyDbClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const PARENT = "projects/demo/locations/us-central1";
const CLUSTER = `${PARENT}/clusters/main`;

describe("SDK endpoint manifest", () => {
  test("covers every (METHOD, path) pair of the AlloyDB v1alpha document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("GET /v1alpha/{parent}/clusters");
    expect(keys).toContain("POST /v1alpha/{parent}/clusters:restore");
    expect(keys).toContain("POST /v1alpha/{parent}:generateClientCertificate");
    expect(keys).toContain("PATCH /v1alpha/{name}");
    expect(keys).toContain("DELETE /v1alpha/{name}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("alloydb."))).toBe(true);
  });
});

describe("AlloyDbClient", () => {
  test("listClusters sends GET with query params and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ clusters: [] }));
    const client = new AlloyDbClient({ fetch, token: "test-token" });
    const result = await client.listClusters(PARENT, {
      query: { pageSize: 10, filter: 'name="main"', orderBy: undefined },
    });
    expect(result).toEqual({ clusters: [] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://alloydb.googleapis.com");
    expect(url.pathname).toBe("/v1alpha/projects/demo/locations/us-central1/clusters");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe('name="main"');
    expect(url.searchParams.has("orderBy")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createCluster posts a JSON body and appends the api key", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1" }));
    const client = createClient({ fetch, apiKey: "demo-key" });
    const created = await client.createCluster(
      PARENT,
      { displayName: "main", clusterType: "PRIMARY" },
      { query: { clusterId: "main" } }
    );
    expect(created).toEqual({ name: "operations/op-1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("key")).toBe("demo-key");
    expect(url.searchParams.get("clusterId")).toBe("main");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "main", clusterType: "PRIMARY" });
  });

  test("operation methods cover GET, DELETE and POST verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = new AlloyDbClient({ fetch });
    const op = `${PARENT}/operations/op-1`;
    await client.getOperation(op, { query: { view: "INSTANCE_VIEW_FULL" } });
    await client.deleteOperation(op);
    await client.cancelOperation(op, {});
    await client.failoverInstance(CLUSTER, { validateOnly: true });
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("view")).toBe("INSTANCE_VIEW_FULL");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`/v1alpha/${op}:cancel`);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`/v1alpha/${CLUSTER}:failover`);
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new AlloyDbClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getOperation("../secrets")).rejects.toThrow("Unsafe path parameter");
    await expect(client.listClusters("projects/a/./b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1alpha/{parent}/users", {})).toThrow("Missing required path parameter");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when exhausted", async () => {
    const first = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ users: [] })
    );
    const client = new AlloyDbClient({ fetch: first.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listUsers(PARENT)).resolves.toEqual({ users: [] });
    expect(first.calls).toHaveLength(2);

    const always = mockFetch(() => json({ error: "down" }, 503));
    const failing = new AlloyDbClient({ fetch: always.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listUsers(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(always.calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 404 } }, 404));
    const client = new AlloyDbClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation(`${PARENT}/operations/missing`)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);

    const injected = new AlloyDbClient({
      fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getOperation(`${PARENT}/operations/op`)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("list_clusters handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ clusters: [{ name: CLUSTER }] }));
    const tools = createMcpTools(new AlloyDbClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_clusters");
    if (!tool) {
      throw new Error("list_clusters tool missing");
    }
    const result = await tool.handler({ parent: PARENT, query: { pageSize: 5 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"clusters":[{"name":"${CLUSTER}"}]}`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("create_user validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new AlloyDbClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_user", { parent: PARENT, unexpected: true });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("invalid input:")).toBe(true);
    expect(calls).toHaveLength(0);
    const traversal = await server.callTool("create_user", { parent: "../secret" });
    expect(traversal.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("create_user", {
      parent: PARENT,
      body: { userType: "ALLOYDB_BUILT_IN" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error and listTools covers every endpoint", async () => {
    const server = createMcpServer(new AlloyDbClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-alloydb-v1alpha-openapi");
    expect(server.version).toBe("v1alpha");
  });
});
