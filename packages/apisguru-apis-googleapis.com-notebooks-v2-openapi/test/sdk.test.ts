import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NotebooksClient,
  SDK_ENDPOINTS,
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

const BASE = "https://notebooks.googleapis.com";
const INSTANCE = "projects/demo/locations/us-central1/instances/notebook-1";

describe("endpoint manifest", () => {
  test("covers every operation of the OpenAPI document exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("PATCH /v2/{name}");
    expect(keys).toContain("POST /v2/{parent}/instances");
    expect(keys).toContain("GET /v2/{resource}:getIamPolicy");
  });

  test("endpoint lookup returns the manifest entry", () => {
    const client = new NotebooksClient();
    expect(client.endpoint("notebooks.projects.locations.instances.list")).toEqual({
      method: "GET",
      path: "/v2/{parent}/instances",
      operationId: "notebooks.projects.locations.instances.list",
    });
  });
});

describe("NotebooksClient", () => {
  test("getOperation calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: true }));
    const client = new NotebooksClient({ fetch });
    const operation = await client.getOperation("projects/demo/locations/us-central1/operations/1");
    expect(operation).toEqual({ name: "operations/1", done: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v2/projects/demo/locations/us-central1/operations/1`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and skips empty values", async () => {
    const { fetch, calls } = mockFetch(() => json({ instances: [] }));
    const client = createClient({ fetch });
    await client.call("notebooks.projects.locations.instances.list", {
      path: { parent: "projects/demo/locations/us-central1" },
      query: { pageSize: 10, filter: "name = demo", orderBy: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/projects/demo/locations/us-central1/instances");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("name = demo");
    expect(url.searchParams.has("orderBy")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/2" }));
    const client = new NotebooksClient({ fetch, accessToken: "test-token" });
    await client.createInstance("projects/demo/locations/us-central1", {
      instanceId: "notebook-1",
      body: { name: INSTANCE },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("instanceId")).toBe("notebook-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: INSTANCE });
  });

  test("typed instance methods use the documented verbs and paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: false }));
    const client = new NotebooksClient({ fetch });
    await client.startInstance(INSTANCE, { body: {} });
    await client.stopInstance(INSTANCE);
    await client.checkUpgradability(INSTANCE);
    expect(calls.map((entry) => `${entry.method} ${new URL(entry.url).pathname}`)).toEqual([
      `POST /v2/${INSTANCE}:start`,
      `POST /v2/${INSTANCE}:stop`,
      `GET /v2/${INSTANCE}:checkUpgradability`,
    ]);
  });

  test("requestedPolicyVersion is sent as options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const client = new NotebooksClient({ fetch });
    await client.getIamPolicy(INSTANCE, { requestedPolicyVersion: 3 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v2/${INSTANCE}:getIamPolicy`);
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("rejects path traversal, empty segments and unknown operations", async () => {
    const client = new NotebooksClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getOperation("projects/demo/../secret")
    ).rejects.toThrow("Unsafe path parameter");
    await expect(client.getOperation("projects//demo")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getOperation("projects/demo\\evil")).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.endpoint("notebooks.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v2/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(() => new NotebooksClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new NotebooksClient({ baseUrl: "https://example.test/api" }).buildUrl("/v2/x").toString()).toBe(
      "https://example.test/api/v2/x"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new NotebooksClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getInstanceConfig("projects/demo/locations/us-central1")).resolves.toEqual({
      ok: true,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new NotebooksClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation("projects/demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new NotebooksClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("projects/demo")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NotebooksClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new NotebooksClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getOperation(
        "projects/demo"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new NotebooksClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getOperation("projects/demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NotebooksClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("projects/demo", { signal: controller.signal })).rejects.toThrow(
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
      expect(tool.inputSchema.safeParse({ path: { name: "projects/demo" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { name: "projects/../demo" } }).success).toBe(false);
    }
    expect(toolNameFor("notebooks.projects.locations.instances.getConfig")).toBe(
      "projects_locations_instances_get_config"
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "notebooks#instance", id: "1" }));
    const tools = createMcpTools(new NotebooksClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "notebooks.projects.locations.instances.list");
    if (!tool) {
      throw new Error("instances list tool missing");
    }
    const result = await tool.handler({ path: { parent: "projects/demo/locations/us-central1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"kind":"notebooks#instance","id":"1"}');
    expect(calls[0]?.url).toBe(`${BASE}/v2/projects/demo/locations/us-central1/instances`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new NotebooksClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("notebooks.projects.locations.operations.get");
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
    const server = createMcpServer(new NotebooksClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-notebooks-v2-openapi");
    expect(server.version).toBe("v2");
  });
});
