import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RemoteBuildExecutionClient,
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

const BASE = "https://admin-remotebuildexecution.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every OpenAPI path and method", () => {
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(8);
    expect(keys.has("DELETE /v1alpha/{name}")).toBe(true);
    expect(keys.has("GET /v1alpha/{name}")).toBe(true);
    expect(keys.has("PATCH /v1alpha/{name}")).toBe(true);
    expect(keys.has("POST /v1alpha/{name}:testNotify")).toBe(true);
    expect(keys.has("GET /v1alpha/{parent}/instances")).toBe(true);
    expect(keys.has("POST /v1alpha/{parent}/instances")).toBe(true);
    expect(keys.has("GET /v1alpha/{parent}/workerpools")).toBe(true);
    expect(keys.has("POST /v1alpha/{parent}/workerpools")).toBe(true);
  });

  test("resolves operation ids and rejects unknown ones", () => {
    const client = new RemoteBuildExecutionClient();
    expect(client.endpoint("remotebuildexecution.projects.operations.get")).toEqual({
      method: "GET",
      path: "/v1alpha/{name}",
      operationId: "remotebuildexecution.projects.operations.get",
    });
    expect(() => client.endpoint("remotebuildexecution.nope")).toThrow("Unknown operation");
  });
});

describe("RemoteBuildExecutionClient", () => {
  test("listInstances calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ instances: [{ name: "projects/demo/instances/a" }] }));
    const client = new RemoteBuildExecutionClient({ fetch });
    const response = await client.listInstances("projects/demo");
    expect(response).toEqual({ instances: [{ name: "projects/demo/instances/a" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha/projects/demo/instances`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createWorkerPool serialises JSON bodies and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new RemoteBuildExecutionClient({ fetch, accessToken: "test-token" });
    await client.createWorkerPool(
      "projects/demo/instances/main",
      { poolId: "pool-1", workerPool: { workerCount: "2" } },
      { query: { fields: "name" } }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      poolId: "pool-1",
      workerPool: { workerCount: "2" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/demo/instances/main/workerpools");
    expect(url.searchParams.get("fields")).toBe("name");
  });

  test("patchWorkerPool forwards update mask and deprecated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: false }));
    const client = createClient({ fetch });
    await client.patchWorkerPool("projects/demo/instances/main/workerpools/pool-1", {
      workerCount: "4",
    }, { updateMask: "worker_count", loggingEnabled: true, name1: "projects/demo/instances/main" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe("/v1alpha/projects/demo/instances/main/workerpools/pool-1");
    expect(url.searchParams.get("updateMask")).toBe("worker_count");
    expect(url.searchParams.get("loggingEnabled")).toBe("true");
    expect(url.searchParams.get("name1")).toBe("projects/demo/instances/main");
  });

  test("listWorkerPools forwards the filter and system parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ workerPools: [] }));
    const client = new RemoteBuildExecutionClient({ fetch, apiKey: "api-key" });
    await client.listWorkerPools("projects/demo/instances/main", {
      filter: "worker_count > 100",
      prettyPrint: false,
      alt: "json",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter")).toBe("worker_count > 100");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("call() executes every operation with path, query and body inputs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => json({ call }));
    const client = new RemoteBuildExecutionClient({ fetch });
    await client.call("remotebuildexecution.projects.instances.workerpools.delete", {
      path: { name: "projects/demo/instances/main/workerpools/pool-1" },
    });
    await client.call("remotebuildexecution.projects.instances.testNotify", {
      path: { name: "projects/demo/instances/main" },
      body: {},
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1alpha/projects/demo/instances/main:testNotify");
  });

  test("rejects path traversal, missing parameters and foreign origins", async () => {
    const client = new RemoteBuildExecutionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getOperation("projects/../secret")
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1alpha/{name}", {})).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "" })).toThrow("Empty path parameter");
    expect(() => new RemoteBuildExecutionClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new RemoteBuildExecutionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("operations/1")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new RemoteBuildExecutionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation("operations/1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: "missing" }, 404));
    await expect(
      new RemoteBuildExecutionClient({ fetch: notFound.fetch, maxRetries: 3 }).getOperation("operations/404")
    ).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new RemoteBuildExecutionClient({ fetch: broken.fetch, maxRetries: 0 }).getOperation("operations/1")
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new RemoteBuildExecutionClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getOperation(
        "operations/1"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new RemoteBuildExecutionClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getOperation("operations/1")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RemoteBuildExecutionClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("operations/1", { signal: controller.signal })).rejects.toThrow("aborted");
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
    expect(toolNameFor("remotebuildexecution.projects.instances.workerpools.delete")).toBe(
      "instances_workerpools_delete"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/42", done: true }));
    const tools = createMcpTools(new RemoteBuildExecutionClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "remotebuildexecution.projects.operations.get");
    if (!tool) {
      throw new Error("operations get tool missing");
    }
    const result = await tool.handler({ path: { name: "operations/42" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"operations/42\",\"done\":true}");
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha/operations/42`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new RemoteBuildExecutionClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("remotebuildexecution.projects.operations.get");
    const invalid = await server.callTool(name, { path: { name: "" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: "operations/1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new RemoteBuildExecutionClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-remotebuildexecution-v1alpha-openapi");
    expect(server.version).toBe("v1alpha");
  });
});
