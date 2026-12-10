import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const EXPECTED_OPERATIONS = 44;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(EXPECTED_OPERATIONS);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /admin/user/self");
    expect(keys).toContain("DELETE /admin/user/self/access_token/{access-token-key}");
    expect(keys).toContain("POST /cluster/{clusterKey}/instances");
    expect(keys).toContain("GET /changelog/shared-rules-graph/{sharedRulesKey}");
    expect(keys).toContain("PUT /shared_rules/{sharedRulesKey}");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("uses the OpenAPI server URL and sends the Token authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ user_key: "u-1", login_email: "a@b.c", checksum: "c" }));
    const client = createClient({ fetch, apiKey: "secret-token" });
    const user = await client.getSelfUser();
    expect(user).toEqual({ user_key: "u-1", login_email: "a@b.c", checksum: "c" });
    expect(calls[0]?.url).toBe("https://api.turbinelabs.io/v1.0/admin/user/self");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Token secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("interpolates path parameters and encodes query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: { zone_key: "z-1" } }));
    const client = new OrchidClient({ fetch });
    await client.getZone("zone/with space");
    expect(calls[0]?.url).toBe("https://api.turbinelabs.io/v1.0/zone/zone%2Fwith%20space");
  });

  test("deleteCluster forwards the checksum query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteCluster("c-1", "sum-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1.0/cluster/c-1");
    expect(url.searchParams.get("checksum")).toBe("sum-1");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("post operations serialize the JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: { zone_key: "z-9" } }));
    const client = new OrchidClient({ fetch });
    await client.createZone({ name: "us-east-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("{\"name\":\"us-east-1\"}");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("put operations hit the keyed resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: {} }));
    const client = new OrchidClient({ fetch });
    await client.updateSharedRules("sr-1", { rules: [] });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1.0/shared_rules/sr-1");
  });

  test("changelog operations pass the pagination window through", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: [], details: {} }));
    const client = new OrchidClient({ fetch });
    await client.getRouteChangelog("r-1", { start: 1, end: 2, max_results: 10, ref_id: "x", direction: "after" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1.0/changelog/route-graph/r-1");
    expect(url.searchParams.get("start")).toBe("1");
    expect(url.searchParams.get("end")).toBe("2");
    expect(url.searchParams.get("max_results")).toBe("10");
    expect(url.searchParams.get("ref_id")).toBe("x");
    expect(url.searchParams.get("direction")).toBe("after");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ result: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listZones()).resolves.toEqual({ result: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProxies().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listListeners()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listRoutes()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listDomains(undefined, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unresolved path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/zone")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/cluster/{clusterKey}")).toThrow("Missing path parameter");
  });

  test("call() exposes the generic request surface", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: {} }));
    const client = new OrchidClient({ fetch });
    await client.call("GET", "/cluster/{clusterKey}", { pathParams: { clusterKey: "c-2" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1.0/cluster/c-2");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(EXPECTED_OPERATIONS);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_zone handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: { zone_key: "z-1", name: "z" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_zone");
    if (!tool) {
      throw new Error("get_zone tool missing");
    }
    const result = await tool.handler({ key: "z-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"result\":{\"zone_key\":\"z-1\",\"name\":\"z\"}}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1.0/zone/z-1");
  });

  test("create_zone handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: { zone_key: "z-2" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_zone", { name: "missing body wrapper" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_zone", { body: { name: "eu-west" } });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.body).toBe("{\"name\":\"eu-west\"}");
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("list_access_tokens", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_OPERATIONS);
  });
});
