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

const BASE = "https://us-west-2-1.aws.cloud2.influxdata.com/api/v2";

describe("SDK endpoint manifest", () => {
  test("lists every operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(180);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.path.startsWith("/"))).toBe(true);
  });

  test("contains representative operations from every resource family", () => {
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const key of [
      "GET /health",
      "GET /ready",
      "POST /write",
      "POST /query",
      "GET /orgs/{orgID}/secrets",
      "PATCH /dashboards/{dashboardID}/cells/{cellID}/view",
      "POST /tasks/{taskID}/runs/{runID}/retry",
    ]) {
      expect(keys.has(key)).toBe(true);
    }
  });

  test("static lookup by operationId resolves the templated path", () => {
    const endpoint = OrchidClient.findOperation("DeleteOrgsIDOwnersID");
    expect(endpoint?.method).toBe("DELETE");
    expect(endpoint?.path).toBe("/orgs/{orgID}/owners/{userID}");
    expect(OrchidClient.findOperation("DoesNotExist")).toBeUndefined();
  });
});

describe("OrchidClient", () => {
  test("GetHealth hits the /health route and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "influxdb", message: "ready for queries", status: "pass", version: "2.0.0" })
    );
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const health = await client.getHealth();
    expect(health).toEqual({
      name: "influxdb",
      message: "ready for queries",
      status: "pass",
      version: "2.0.0",
    });
    expect(calls[0]?.url).toBe(`${BASE}/health`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Token secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("GetReady decodes the readiness payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ready", up: "14m45s" }));
    const client = createClient({ fetch });
    const ready = await client.getReady();
    expect(ready).toEqual({ status: "ready", up: "14m45s" });
    expect(calls[0]?.url).toBe(`${BASE}/ready`);
  });

  test("GetRoutes resolves the root path", async () => {
    const { fetch, calls } = mockFetch(() => json({ buckets: "/api/v2/buckets", me: "/api/v2/me" }));
    const client = new OrchidClient({ fetch });
    const routes = await client.getRoutes();
    expect(routes).toEqual({ buckets: "/api/v2/buckets", me: "/api/v2/me" });
    expect(calls[0]?.url).toBe(`${BASE}/`);
  });

  test("path parameters are expanded and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ buckets: [] }));
    const client = new OrchidClient({ fetch });
    await client.invoke("GetSourcesIDBuckets", {
      pathParams: { sourceID: "source/with slash" },
      query: { org: "my-org" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/sources/source%2Fwith%20slash/buckets");
    expect(url.searchParams.get("org")).toBe("my-org");
  });

  test("missing path parameters throw before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.invoke("GetOrgsID", {})).rejects.toThrow("Missing path parameter: orgID");
    expect(calls).toHaveLength(0);
  });

  test("query arrays are appended and empty values are dropped", async () => {
    const { fetch, calls } = mockFetch(() => json({ scrapers: [] }));
    const client = new OrchidClient({ fetch });
    await client.invoke("GetScrapers", {
      query: { id: ["a", "b"], org: "", orgID: "org-1", name: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("id")).toEqual(["a", "b"]);
    expect(url.searchParams.has("org")).toBe(false);
    expect(url.searchParams.has("name")).toBe(false);
    expect(url.searchParams.get("orgID")).toBe("org-1");
  });

  test("PostWrite sends line protocol with the bucket and org query", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, token: "t" });
    const result = await client.write("cpu,host=a value=1i 100", {
      org: "acme",
      bucket: "telemetry",
      precision: "ns",
    });
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/write");
    expect(url.searchParams.get("org")).toBe("acme");
    expect(url.searchParams.get("bucket")).toBe("telemetry");
    expect(url.searchParams.get("precision")).toBe("ns");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("cpu,host=a value=1i 100");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
  });

  test("PostQuery serializes a JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response("result,table,_value\n,0,42\n", {
        status: 200,
        headers: { "Content-Type": "text/csv" },
      })
    );
    const client = new OrchidClient({ fetch });
    const output = await client.query({ query: 'from(bucket:"b") |> range(start: -1h)' });
    expect(output).toBe("result,table,_value\n,0,42\n");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      query: 'from(bucket:"b") |> range(start: -1h)',
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ orgs: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.invoke("GetOrgs")).resolves.toEqual({ orgs: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.invoke("GetBuckets").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "unauthorized", message: "bad" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.invoke("GetMe")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.invoke("GetFlags", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-HTTP base URLs and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test/api" });
    expect(() => client.buildUrl("/health")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => safe.buildUrl("//evil.test/steal")).toThrow("SSRF blocked");
  });

  test("rejects CRLF injection in headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, token: "tok\r\nX-Injected: 1" });
    await expect(client.invoke("GetHealth")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path-parameter tool rejects incomplete input", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_orgs_id", { pathParams: {} });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("get_orgs_id handler executes the SDK call with the given parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "acme", id: "org-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch, token: "t" }));
    const tool = tools.find((entry) => entry.operationId === "GetOrgsID");
    if (!tool) {
      throw new Error("GetOrgsID tool missing");
    }
    const result = await tool.handler({ pathParams: { orgID: "org-1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "acme", id: "org-1" }));
    expect(calls[0]?.url).toBe(`${BASE}/orgs/org-1`);
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "not found", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_buckets_id", { pathParams: { bucketID: "b1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("write tool forwards raw line protocol and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("post_write", {
      query: { org: "acme", bucket: "b1" },
      rawBody: "m,t=1 v=2 10",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/write");
    expect(url.searchParams.get("bucket")).toBe("b1");
    expect(calls[0]?.body).toBe("m,t=1 v=2 10");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
