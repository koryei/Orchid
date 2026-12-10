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

const BASE = "https://tpu.googleapis.com";
const PARENT = "projects/demo/locations/us-central1";

describe("endpoint manifest", () => {
  test("covers every operation of the Cloud TPU specification", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("tpu.projects.locations.list")).toEqual({
      method: "GET",
      path: "/v2/{name}/locations",
      operationId: "tpu.projects.locations.list",
    });
    expect(byId.get("tpu.projects.locations.nodes.create")?.method).toBe("POST");
    expect(byId.get("tpu.projects.locations.nodes.patch")?.path).toBe("/v2/{name}");
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("TpuClient", () => {
  test("listLocations calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "us-central1" }] }));
    const client = new TpuClient({ fetch });
    const response = await client.listLocations("projects/demo");
    expect(response).toEqual({ locations: [{ locationId: "us-central1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v2/projects/demo/locations`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and drops empty values", async () => {
    const { fetch, calls } = mockFetch(() => json({ nodes: [] }));
    const client = createClient({ fetch, apiKey: "demo-key" });
    await client.call("tpu.projects.locations.nodes.list", {
      path: { parent: PARENT },
      query: { pageSize: 10, pageToken: "next", filter: undefined, orderBy: null },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v2/${PARENT}/nodes`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(url.searchParams.get("key")).toBe("demo-key");
    expect(url.searchParams.has("filter")).toBe(false);
    expect(url.searchParams.has("orderBy")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const client = new TpuClient({ fetch, accessToken: "test-token" });
    await client.call("tpu.projects.locations.nodes.create", {
      path: { parent: PARENT },
      query: { nodeId: "node-1" },
      body: { name: "node-1", runtimeVersion: "tpu-vm-tf-2.15" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "node-1",
      runtimeVersion: "tpu-vm-tf-2.15",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("nodeId")).toBe("node-1");
  });

  test("call() dispatches every HTTP method in the manifest", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new TpuClient({ fetch });
    await client.call("tpu.projects.locations.queuedResources.delete", {
      path: { name: "projects/p/locations/l/queuedResources/q" },
    });
    await client.call("tpu.projects.locations.nodes.patch", {
      path: { name: "projects/p/locations/l/nodes/n" },
      body: {},
    });
    await client.call("tpu.projects.locations.operations.cancel", {
      path: { name: "projects/p/locations/l/operations/o" },
    });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH", "POST"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/v2/projects/p/locations/l/operations/o:cancel");
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new TpuClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("tpu.projects.locations.list", { path: { name: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("tpu.projects.locations.list", { path: { name: "projects/../../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("tpu.projects.locations.list", { path: { name: "projects/%2e%2e" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("tpu.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v2/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new TpuClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2")).toThrow(
      "Unsupported protocol"
    );
    expect(new TpuClient({ baseUrl: "https://example.test/api" }).buildUrl("/v2/nodes").toString()).toBe(
      "https://example.test/api/v2/nodes"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new TpuClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/demo")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new TpuClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNodes("projects/demo").catch((err: unknown) => err);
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
    await expect(client.listLocations("projects/demo")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TpuClient({ fetch, maxRetries: 0 });
    await expect(client.listLocations("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new TpuClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).listLocations(
        "projects/demo"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new TpuClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listLocations("projects/demo")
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
    await expect(client.listLocations("projects/demo", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { bogus: "demo" } }).success).toBe(false);
    }
    expect(toolNameFor("tpu.projects.locations.nodes.list")).toBe("nodes_list");
    expect(toolNameFor("tpu.projects.locations.queuedResources.create")).toBe(
      "queued_resources_create"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo", locationId: "us-central1" }));
    const tools = createMcpTools(new TpuClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "tpu.projects.locations.list");
    if (!tool) {
      throw new Error("locations list tool missing");
    }
    const result = await tool.handler({ path: { name: "projects/demo" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"projects/demo","locationId":"us-central1"}');
    expect(calls[0]?.url).toBe(`${BASE}/v2/projects/demo/locations`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new TpuClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("tpu.projects.locations.list");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: "projects/demo" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TpuClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-tpu-v2-openapi");
    expect(server.version).toBe("v2");
  });
});
