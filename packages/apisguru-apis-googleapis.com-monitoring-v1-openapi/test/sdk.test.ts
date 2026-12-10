import { describe, expect, test } from "bun:test";
import { ApiError, MonitoringClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const BASE = "https://monitoring.googleapis.com";

describe("endpoint manifest", () => {
  test("covers the OpenAPI document operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("monitoring.projects.dashboards.get")).toEqual({
      method: "GET",
      path: "/v1/{name}",
      operationId: "monitoring.projects.dashboards.get",
    });
    expect(byId.get("monitoring.projects.dashboards.delete")?.method).toBe("DELETE");
    expect(byId.get("monitoring.projects.dashboards.patch")?.method).toBe("PATCH");
    expect(byId.get("monitoring.projects.dashboards.list")?.path).toBe("/v1/{parent}/dashboards");
    expect(byId.get("monitoring.projects.dashboards.create")?.method).toBe("POST");
    expect(byId.get("monitoring.projects.location.prometheus.api.v1.query")?.method).toBe("POST");
    expect(byId.get("monitoring.projects.location.prometheus.api.v1.label.values")?.path).toBe(
      "/v1/{name}/location/{location}/prometheus/api/v1/label/{label}/values"
    );
    expect(byId.get("monitoring.locations.global.metricsScopes.projects.create")?.path).toBe(
      "/v1/{parent}/projects"
    );
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("MonitoringClient", () => {
  test("getDashboard calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "dash", displayName: "Demo" }));
    const client = new MonitoringClient({ fetch });
    const dashboard = await client.getDashboard("projects/demo/dashboards/1");
    expect(dashboard).toEqual({ name: "dash", displayName: "Demo" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/dashboards/1`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listDashboards forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ dashboards: [] }));
    const client = createClient({ fetch });
    await client.listDashboards("projects/demo", {
      query: { pageSize: 10, pageToken: "next", validateOnly: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/dashboards");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(url.searchParams.has("validateOnly")).toBe(false);
  });

  test("createDashboard serialises the JSON body with a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/dashboards/2" }));
    const client = new MonitoringClient({ fetch, accessToken: "test-token" });
    await client.createDashboard("projects/demo", { displayName: "New" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "New" });
  });

  test("call() resolves nested prometheus paths with several path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "success" }));
    const client = new MonitoringClient({ fetch });
    await client.call("monitoring.projects.location.prometheus.api.v1.label.values", {
      path: { name: "projects/demo", location: "global", label: "job" },
      query: { start: "100", end: "200" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/location/global/prometheus/api/v1/label/job/values");
    expect(url.searchParams.get("start")).toBe("100");
    expect(url.searchParams.get("end")).toBe("200");
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new MonitoringClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("monitoring.projects.dashboards.get", { path: { name: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(client.getDashboard("projects/../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getDashboard("projects//dashboards")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getDashboard("projects\\demo")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getDashboard("")).rejects.toThrow("Empty path parameter");
    expect(() => client.endpoint("monitoring.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps same-origin paths", () => {
    expect(() => new MonitoringClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new MonitoringClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/x").toString()).toBe(
      "https://example.test/api/v1/x"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new MonitoringClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDashboard("projects/demo/dashboards/1")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new MonitoringClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDashboard("projects/demo/dashboards/1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new MonitoringClient({ fetch, maxRetries: 3 });
    await expect(client.getDashboard("projects/demo/dashboards/1")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MonitoringClient({ fetch, maxRetries: 0 });
    await expect(client.getDashboard("projects/demo/dashboards/1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new MonitoringClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getDashboard(
        "projects/demo/dashboards/1"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new MonitoringClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getDashboard(
        "projects/demo/dashboards/1"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MonitoringClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getDashboard("projects/demo/dashboards/1", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: "projects/demo/dashboards/1" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { name: "../escape" } }).success).toBe(false);
    }
    expect(toolNameFor("monitoring.projects.dashboards.get")).toBe("projects_dashboards_get");
    expect(toolNameFor("monitoring.projects.location.prometheus.api.v1.query_range")).toBe(
      "projects_location_prometheus_api_v1_query_range"
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/dashboards/1" }));
    const tools = createMcpTools(new MonitoringClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "monitoring.projects.dashboards.get");
    if (!tool) {
      throw new Error("dashboard get tool missing");
    }
    const result = await tool.handler({ path: { name: "projects/demo/dashboards/1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"projects/demo/dashboards/1\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/dashboards/1`);
  });

  test("handler passes bodies for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const tools = createMcpTools(new MonitoringClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "monitoring.projects.dashboards.patch");
    if (!tool) {
      throw new Error("dashboard patch tool missing");
    }
    const result = await tool.handler({
      path: { name: "projects/demo/dashboards/1" },
      query: { validateOnly: true },
      body: { displayName: "Patched" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("validateOnly")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Patched" });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new MonitoringClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("monitoring.projects.dashboards.get");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: "projects/demo/dashboards/1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new MonitoringClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-monitoring-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
