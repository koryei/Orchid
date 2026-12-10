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

const INSTANCE = "projects/demo/locations/us-central1/instances/cache-a";
const PARENT = "projects/demo/locations/us-central1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("PATCH /v1beta1/{name}");
    expect(keys).toContain("POST /v1beta1/{parent}/instances");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOperation builds the resource path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: `${PARENT}/operations/op-1`, done: true }));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const operation = await client.getOperation(`${PARENT}/operations/op-1`);
    expect(operation.done).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://redis.googleapis.com/v1beta1/${PARENT}/operations/op-1`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listInstances forwards filter, pageSize and pageToken as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ instances: [{ name: INSTANCE }], nextPageToken: "next" }));
    const client = createClient({ fetch, apiKey: "api-key-1" });
    const response = await client.listInstances(PARENT, { filter: "state=READY", pageSize: 10, pageToken: "prev" });
    expect(response.instances?.[0]?.name).toBe(INSTANCE);
    expect(response.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/instances`);
    expect(url.searchParams.get("filter")).toBe("state=READY");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("prev");
    expect(url.searchParams.get("key")).toBe("api-key-1");
  });

  test("createInstance posts the instance body with the instanceId query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: `${PARENT}/operations/create-1` }));
    const client = new OrchidClient({ fetch });
    const operation = await client.createInstance(
      PARENT,
      { name: INSTANCE, tier: "STANDARD_HA", memorySizeGb: 5 },
      { instanceId: "cache-a" }
    );
    expect(operation.name).toBe(`${PARENT}/operations/create-1`);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("instanceId")).toBe("cache-a");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: INSTANCE,
      tier: "STANDARD_HA",
      memorySizeGb: 5,
    });
  });

  test("patchInstance sends PATCH with the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: `${PARENT}/operations/patch-1` }));
    const client = new OrchidClient({ fetch });
    await client.patchInstance(INSTANCE, { displayName: "renamed" }, { updateMask: "displayName" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe(`/v1beta1/${INSTANCE}`);
    expect(url.searchParams.get("updateMask")).toBe("displayName");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "renamed" });
  });

  test("getInstanceAuthString returns the auth string payload", async () => {
    const { fetch } = mockFetch(() => json({ authString: "secret-auth" }));
    const client = new OrchidClient({ fetch });
    await expect(client.getInstanceAuthString(INSTANCE)).resolves.toEqual({ authString: "secret-auth" });
  });

  test("deleteOperation returns an empty object for an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteOperation(`${PARENT}/operations/op-1`, { requestId: "uuid-1" });
    expect(result).toEqual({});
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("requestId")).toBe("uuid-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations(PARENT)).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listClusters(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("projects/demo/locations/x/operations/y")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listInstances(PARENT, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects path traversal segments and non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "https://redis.googleapis.com" });
    expect(() => client.buildUrl("/v1beta1/{name}", { name: "projects/../secrets" })).toThrow(
      "Path traversal segment rejected"
    );
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/v1beta1/{parent}/instances", { parent: PARENT })).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listLocations(PARENT)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /v1beta1/{name}/authString");
    expect(keys).toContain("POST /v1beta1/{parent}/clusters");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_operation handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: `${PARENT}/operations/op-9`, done: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_operation");
    if (!tool) {
      throw new Error("get_operation tool missing");
    }
    const result = await tool.handler({ name: `${PARENT}/operations/op-9` });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: `${PARENT}/operations/op-9`,
      done: true,
    });
  });

  test("create_cluster validates input and posts the cluster body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: `${PARENT}/operations/cluster-1` }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_cluster", { parent: PARENT, cluster: { shardCount: "3" } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_cluster", {
      parent: PARENT,
      clusterId: "cluster-a",
      cluster: { shardCount: 3, replicaCount: 1 },
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("clusterId")).toBe("cluster-a");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ shardCount: 3, replicaCount: 1 });
  });

  test("export_instance maps the uri into the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: `${PARENT}/operations/export-1` }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("export_instance", { name: INSTANCE, uri: "gs://bucket/dump.rdb" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      outputConfig: { gcsDestination: { uri: "gs://bucket/dump.rdb" } },
    });
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("list_locations", { name: PARENT });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
