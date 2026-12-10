import { describe, expect, test } from "bun:test";
import path from "node:path";
import { ApiError, SDK_ENDPOINTS, TpuClient, createClient, type FetchLike } from "../src/client";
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

const BASE = "https://tpu.googleapis.com";
const PARENT = "projects/demo/locations/us-central1-a";

interface SpecOperation {
  operationId?: string;
}

interface SpecDocument {
  paths: Record<string, Record<string, SpecOperation | undefined>>;
}

const SPEC_PATH = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-googleapis.com-tpu-v2alpha1-openapi.json"
);
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers 100% of the specification operations", async () => {
    const doc = (await Bun.file(SPEC_PATH).json()) as SpecDocument;
    const expected: string[] = [];
    for (const [endpointPath, item] of Object.entries(doc.paths)) {
      for (const method of METHODS) {
        if (item[method] && typeof item[method] === "object") {
          expected.push(`${method.toUpperCase()} ${endpointPath}`);
        }
      }
    }
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(expected.length).toBe(19);
    expect([...actual].sort()).toEqual([...expected].sort());
  });

  test("every endpoint carries a unique non-empty operation id", () => {
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.path)).size).toBe(15);
  });

  test("MCP_TOOLS mirrors the SDK manifest exactly", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });
});

describe("TpuClient", () => {
  test("listNodes calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ nodes: [{ name: "n1" }] }));
    const client = new TpuClient({ fetch });
    const result = await client.listNodes(PARENT);
    expect(result).toEqual({ nodes: [{ name: "n1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v2alpha1/${PARENT}/nodes`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and coerces documented scalar types", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = createClient({ fetch });
    await client.call("tpu.projects.locations.list", {
      path: { name: "projects/demo" },
      query: { pageSize: 25, filter: "locationId=us-central1", pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2alpha1/projects/demo/locations");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("filter")).toBe("locationId=us-central1");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() sends the API key and serialises JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const client = new TpuClient({ fetch, accessToken: "test-token", apiKey: "test-key" });
    await client.call("tpu.projects.locations.nodes.create", {
      path: { parent: PARENT },
      query: { nodeId: "node-1" },
      body: { runtimeVersion: "tpu-vm-tf-2.13.0" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("test-key");
    expect(url.searchParams.get("nodeId")).toBe("node-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ runtimeVersion: "tpu-vm-tf-2.13.0" });
  });

  test("deleteQueuedResource sends DELETE with a boolean query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/2" }));
    const client = new TpuClient({ fetch });
    await client.deleteQueuedResource("projects/demo/locations/l/queuedResources/q", {
      query: { force: true },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v2alpha1/projects/demo/locations/l/queuedResources/q");
    expect(url.searchParams.get("force")).toBe("true");
  });

  test("rejects path traversal, unknown operations and missing parameters", async () => {
    const client = new TpuClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("tpu.projects.locations.nodes.list", { path: { parent: "projects/../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("tpu.projects.locations.nodes.list", { path: { parent: "projects/a b" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("tpu.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v2alpha1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and preserves configured base paths", () => {
    expect(() => new TpuClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2alpha1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new TpuClient({ baseUrl: "https://example.test/api" }).buildUrl("/v2alpha1/x").toString()).toBe(
      "https://example.test/api/v2alpha1/x"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new TpuClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listNodes(PARENT)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new TpuClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNodes(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new TpuClient({ fetch, maxRetries: 3 });
    await expect(client.listNodes(PARENT)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TpuClient({ fetch, maxRetries: 0 });
    await expect(client.listNodes(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new TpuClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).listNodes(PARENT)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new TpuClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listNodes(PARENT)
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
    await expect(client.listNodes(PARENT, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const listNodes = MCP_TOOLS.find((tool) => tool.operationId === "tpu.projects.locations.nodes.list");
    if (!listNodes) {
      throw new Error("nodes list tool missing");
    }
    expect(listNodes.inputSchema.safeParse({ path: { parent: PARENT } }).success).toBe(true);
    expect(listNodes.inputSchema.safeParse({ path: {} }).success).toBe(false);
    expect(listNodes.inputSchema.safeParse({ path: { parent: PARENT }, query: { bogus: 1 } }).success).toBe(
      false
    );
    expect(toolNameFor("tpu.projects.locations.queuedResources.list")).toBe(
      "locations_queued_resources_list"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/locations/l/nodes/n1" }));
    const tools = createMcpTools(new TpuClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "tpu.projects.locations.nodes.list");
    if (!tool) {
      throw new Error("nodes list tool missing");
    }
    const result = await tool.handler({ path: { parent: PARENT }, query: { pageSize: 1 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"projects/demo/locations/l/nodes/n1\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v2alpha1/${PARENT}/nodes?pageSize=1`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new TpuClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("tpu.projects.locations.nodes.list");
    const invalid = await server.callTool(name, { path: { parent: "projects/../../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { path: {} });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { parent: PARENT } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TpuClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-tpu-v2alpha1-openapi");
    expect(server.version).toBe("v2alpha1");
  });
});
