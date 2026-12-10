import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ENDPOINTS,
  HetznerCloudClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body?: string;
  auth?: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      auth: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ error: { code: "unexpected" } }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SERVERS = {
  servers: [
    { id: 42, name: "web-1", status: "running" },
    { id: 43, name: "web-2", status: "off" },
  ],
  meta: { pagination: { page: 1, per_page: 25, previous_page: null, next_page: null, last_page: 1, total_entries: 2 } },
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the full Hetzner Cloud surface", () => {
    expect(SDK_ENDPOINTS.length).toBe(144);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.has("GET /servers")).toBe(true);
    expect(keys.has("POST /servers"));
    expect(keys.has("DELETE /volumes/{id}")).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("MCP_TOOLS mirrors every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("ENDPOINTS records parameters per operation", () => {
    const metrics = ENDPOINTS.find((e) => e.method === "GET" && e.path === "/servers/{id}/metrics");
    expect(metrics).toBeDefined();
    const names = (metrics?.params ?? []).map((p) => `${p.name}:${p.required}`);
    expect(names).toContain("id:true");
    expect(names).toContain("type:true");
    expect(names).toContain("step:false");
  });
});

describe("HetznerCloudClient", () => {
  test("lists servers with query filters and bearer auth", async () => {
    const mock = makeFetch([jsonResponse(SERVERS)]);
    const client = createClient({ fetch: mock.fetch, token: "test-token" });
    const result = await client.request<typeof SERVERS>("GET", "/servers", {
      query: { name: "web-1", sort: "id:asc", status: "running" },
    });

    expect(result.servers.length).toBe(2);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.auth).toBe("Bearer test-token");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.hetzner.cloud");
    expect(url.pathname).toBe("/v1/servers");
    expect(url.searchParams.get("name")).toBe("web-1");
    expect(url.searchParams.get("sort")).toBe("id:asc");
    expect(url.searchParams.get("status")).toBe("running");
  });

  test("interpolates and encodes path parameters", async () => {
    const mock = makeFetch([jsonResponse({ action: { id: 1 } })]);
    const client = createClient({ fetch: mock.fetch });
    await client.request("GET", "/servers/{id}/actions/{action_id}", {
      pathParams: { id: 42, action_id: 7 },
    });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/servers/42/actions/7");
  });

  test("rejects missing path parameters before sending", async () => {
    const mock = makeFetch([]);
    const client = createClient({ fetch: mock.fetch });
    await expect(client.request("GET", "/servers/{id}", {})).rejects.toThrow("Missing path parameter: id");
    expect(mock.calls.length).toBe(0);
  });

  test("sends JSON bodies on POST", async () => {
    const mock = makeFetch([jsonResponse({ server: { id: 99 } })]);
    const client = createClient({ fetch: mock.fetch });
    const body = { name: "new-server", server_type: "cx11", image: "ubuntu-22.04" };
    await client.request("POST", "/servers", { body });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries a 429 response honouring Retry-After", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { code: "rate_limit_exceeded" } }, 429, { "Retry-After": "0" }),
      jsonResponse(SERVERS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.request<typeof SERVERS>("GET", "/servers");
    expect(result.servers.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { code: "unavailable" } }, 503),
      jsonResponse({ error: { code: "unavailable" } }, 503),
      jsonResponse(SERVERS),
    ]);
    const client = new HetznerCloudClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.request<typeof SERVERS>("GET", "/servers");
    expect(result.meta.pagination.total_entries).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "not_found" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const error = await client.request("GET", "/servers/{id}", { pathParams: { id: 1 } }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("blocks CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SERVERS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.request("GET", "/servers")).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-http base URLs (SSRF guard)", () => {
    const client = createClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/servers")).toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("server list tool validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(SERVERS)]);
    const tool = findTool("get_servers");
    expect(tool).toBeDefined();
    if (!tool) return;
    const parsed = tool.inputSchema.safeParse({ query: { status: "running" } });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const bound = createTool(
      { method: "GET", path: "/servers", operationId: "get_servers", params: [
        { name: "status", location: "query", required: false, type: "string" },
      ], hasBody: false },
      { fetch: mock.fetch }
    );
    const result = await bound.handler(parsed.data);
    expect(result).toBeDefined();
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/servers");
    expect(url.searchParams.get("status")).toBe("running");
  });

  test("path-parameter tool requires its path params", () => {
    const tool = findTool("get_servers_id");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ pathParams: { id: 5 } }).success).toBe(true);
  });

  test("create server tool accepts a JSON body", async () => {
    const mock = makeFetch([jsonResponse({ server: { id: 5 } })]);
    const tool = findTool("post_servers");
    expect(tool).toBeDefined();
    if (!tool) return;
    const parsed = tool.inputSchema.safeParse({ body: { name: "srv", server_type: "cx11", image: "ubuntu" } });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    const bound = createTool(
      { method: "POST", path: "/servers", operationId: "post_servers", params: [], hasBody: true },
      { fetch: mock.fetch }
    );
    await bound.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").name).toBe("srv");
  });
});
