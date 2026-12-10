import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TpuClient,
  createClient,
  type FetchLike,
} from "../src/client";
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

function pathParamsFor(template: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key !== undefined) {
      params[key] = "projects/demo/locations/us-central1-a";
    }
  }
  return params;
}

const BASE = "https://tpu.googleapis.com";

describe("endpoint manifest", () => {
  test("lists every operation of the TPU v1 document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /v1/{name}");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}/locations");
    expect(keys).toContain("GET /v1/{name}/operations");
    expect(keys).toContain("POST /v1/{name}:cancel");
    expect(keys).toContain("POST /v1/{name}:reimage");
    expect(keys).toContain("POST /v1/{name}:start");
    expect(keys).toContain("POST /v1/{name}:stop");
    expect(keys).toContain("GET /v1/{parent}/acceleratorTypes");
    expect(keys).toContain("GET /v1/{parent}/nodes");
    expect(keys).toContain("POST /v1/{parent}/nodes");
    expect(keys).toContain("GET /v1/{parent}/tensorflowVersions");
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(12);
  });
});

describe("TpuClient", () => {
  test("listNodes calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ nodes: [{ name: "n1" }] }));
    const client = new TpuClient({ fetch });
    const result = await client.listNodes("projects/demo/locations/us-central1-a");
    expect(result).toEqual({ nodes: [{ name: "n1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/locations/us-central1-a/nodes`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = createClient({ fetch });
    await client.call("tpu.projects.locations.list", {
      path: { name: "projects/demo" },
      query: { pageSize: 10, filter: "displayName=us", pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/locations");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("displayName=us");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const client = new TpuClient({ fetch, accessToken: "test-token" });
    const operation = await client.call("tpu.projects.locations.nodes.create", {
      path: { parent: "projects/demo/locations/us-central1-a" },
      query: { nodeId: "node-1" },
      body: { acceleratorType: "v3-8", tensorflowVersion: "2.11.0" },
    });
    expect(operation).toEqual({ name: "operations/1", done: false });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      acceleratorType: "v3-8",
      tensorflowVersion: "2.11.0",
    });
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new TpuClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("tpu.projects.locations.list", { path: { name: "projects/../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("tpu.projects.locations.list", { path: { name: "projects/%2e%2e/secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("tpu.projects.locations.list", { path: { name: "projects/demo\\x" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("tpu.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(() => new TpuClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/nodes")).toThrow(
      "Unsupported protocol"
    );
    expect(new TpuClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/nodes").toString()).toBe(
      "https://example.test/api/v1/nodes"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new TpuClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listNodes("projects/demo/locations/us-central1-a")).resolves.toEqual({
      ok: true,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new TpuClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLocations("projects/demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new TpuClient({ fetch, maxRetries: 3 });
    await expect(client.listNodes("projects/demo/locations/us-central1-a")).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TpuClient({ fetch, maxRetries: 0 });
    await expect(client.listNodes("projects/demo/locations/us-central1-a")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new TpuClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).listNodes("p")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new TpuClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listNodes("p")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new TpuClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listNodes("p", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("times out a hanging request through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new TpuClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listNodes("p")).rejects.toThrow("timeout");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: pathParamsFor(tool.path) }).success).toBe(true);
    }
    expect(toolNameFor("tpu.projects.locations.nodes.list")).toBe("projects_locations_nodes_list");
    expect(toolNameFor("tpu.projects.locations.tensorflowVersions.get")).toBe(
      "projects_locations_tensorflow_versions_get"
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("rejects traversal, unknown query parameters and missing path parameters", () => {
    const listNodes = MCP_TOOLS.find((tool) => tool.operationId === "tpu.projects.locations.nodes.list");
    if (!listNodes) {
      throw new Error("nodes list tool missing");
    }
    expect(listNodes.inputSchema.safeParse({ path: { parent: "projects/../secret" } }).success).toBe(
      false
    );
    expect(listNodes.inputSchema.safeParse({ path: { parent: "projects/a%2fb" } }).success).toBe(false);
    expect(listNodes.inputSchema.safeParse({ path: {} }).success).toBe(false);
    expect(
      listNodes.inputSchema.safeParse({ path: { parent: "p" }, query: { unknown: "x" } }).success
    ).toBe(false);
    expect(
      listNodes.inputSchema.safeParse({ path: { parent: "p" }, query: { pageSize: 5 } }).success
    ).toBe(true);
  });

  test("strictly validates node creation bodies", () => {
    const createNode = MCP_TOOLS.find((tool) => tool.operationId === "tpu.projects.locations.nodes.create");
    if (!createNode) {
      throw new Error("nodes create tool missing");
    }
    expect(
      createNode.inputSchema.safeParse({
        path: { parent: "projects/demo/locations/eu" },
        query: { nodeId: "node-1" },
        body: { acceleratorType: "v3-8", tensorflowVersion: "2.11.0" },
      }).success
    ).toBe(true);
    expect(
      createNode.inputSchema.safeParse({
        path: { parent: "projects/demo/locations/eu" },
        body: { unknownField: 1 },
      }).success
    ).toBe(false);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: "2.11.0", name: "projects/demo" }));
    const tools = createMcpTools(new TpuClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "tpu.projects.locations.nodes.list");
    if (!tool) {
      throw new Error("nodes list tool missing");
    }
    const result = await tool.handler({ path: { parent: "projects/demo/locations/eu" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"version":"2.11.0","name":"projects/demo"}');
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/locations/eu/nodes`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new TpuClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("tpu.projects.locations.nodes.list");
    const invalid = await server.callTool(name, { path: { parent: "projects/../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const wrongType = await server.callTool(name, {
      path: { parent: "p" },
      query: { pageSize: "ten" },
    });
    expect(wrongType.isError).toBe(true);
    const failure = await server.callTool(name, { path: { parent: "projects/demo/locations/eu" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TpuClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.listTools().every((tool) => typeof tool.inputSchema.safeParse === "function")).toBe(
      true
    );
    expect(server.name).toBe("apisguru-apis-googleapis.com-tpu-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
