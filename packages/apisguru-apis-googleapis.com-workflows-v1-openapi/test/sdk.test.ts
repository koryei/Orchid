import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WorkflowsClient,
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

const BASE = "https://workflows.googleapis.com";
const WORKFLOW = "projects/demo/locations/us-central1/workflows/flow";

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("GET /v1/{name}/locations");
    expect(keys).toContain("GET /v1/{name}/operations");
    expect(keys).toContain("GET /v1/{name}:listRevisions");
    expect(keys).toContain("GET /v1/{parent}/workflows");
    expect(keys).toContain("POST /v1/{parent}/workflows");
  });

  test("keeps operation ids unique and non-empty", () => {
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id.startsWith("workflows.")).toBe(true);
    }
  });
});

describe("WorkflowsClient", () => {
  test("getWorkflow calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: WORKFLOW, state: "ACTIVE" }));
    const client = new WorkflowsClient({ fetch });
    const workflow = await client.getWorkflow(WORKFLOW);
    expect(workflow).toEqual({ name: WORKFLOW, state: "ACTIVE" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/${WORKFLOW}`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ workflows: [] }));
    const client = createClient({ fetch });
    await client.call("workflows.projects.locations.workflows.list", {
      path: { parent: "projects/demo/locations/us-central1" },
      query: { pageSize: 10, filter: 'state="ACTIVE"', orderBy: "createTime desc", pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/locations/us-central1/workflows");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe('state="ACTIVE"');
    expect(url.searchParams.get("orderBy")).toBe("createTime desc");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations with bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/operations/1" }));
    const client = new WorkflowsClient({ fetch, accessToken: "test-token" });
    await client.call("workflows.projects.locations.workflows.create", {
      path: { parent: "projects/demo/locations/us-central1" },
      query: { workflowId: "flow" },
      body: { sourceContents: "main:\n  steps:\n    - return: 1" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("workflowId")).toBe("flow");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      sourceContents: "main:\n  steps:\n    - return: 1",
    });
  });

  test("patchWorkflow and deleteWorkflow use PATCH and DELETE verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = new WorkflowsClient({ fetch });
    await client.patchWorkflow(WORKFLOW, { description: "updated" }, { query: { updateMask: "description" } });
    await client.deleteWorkflow(WORKFLOW);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "updated" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("description");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("listRevisions and listOperations target the colon-suffixed and nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ workflows: [] }));
    const client = new WorkflowsClient({ fetch });
    await client.listRevisions(WORKFLOW, { query: { pageSize: 5 } });
    await client.listOperations("projects/demo/locations/us-central1");
    expect(calls[0]?.url).toBe(`${BASE}/v1/${WORKFLOW}:listRevisions?pageSize=5`);
    expect(calls[1]?.url).toBe(`${BASE}/v1/projects/demo/locations/us-central1/operations`);
  });

  test("rejects path traversal, empty segments and unknown operations", async () => {
    const client = new WorkflowsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getWorkflow("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getWorkflow("projects/../../etc/passwd")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getWorkflow("projects\\demo")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getWorkflow("projects/%2e%2e/x")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getWorkflow("projects//workflows")).rejects.toThrow("Empty path segment");
    expect(() => client.endpoint("workflows.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and resolves custom base paths", () => {
    expect(() => new WorkflowsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new WorkflowsClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/x").toString()).toBe(
      "https://example.test/api/v1/x"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new WorkflowsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getWorkflow(WORKFLOW)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new WorkflowsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWorkflow(WORKFLOW).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new WorkflowsClient({ fetch, maxRetries: 3 });
    await expect(client.getWorkflow(WORKFLOW)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new WorkflowsClient({ fetch, maxRetries: 0 });
    await expect(client.getWorkflow(WORKFLOW)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new WorkflowsClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getWorkflow(WORKFLOW)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new WorkflowsClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getWorkflow(WORKFLOW)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new WorkflowsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getWorkflow(WORKFLOW, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: WORKFLOW } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { name: "../../etc/passwd" } }).success).toBe(false);
    }
    expect(toolNameFor("workflows.projects.locations.workflows.listRevisions")).toBe(
      "projects_locations_workflows_list_revisions"
    );
  });

  test("tool names are unique across the catalogue", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: WORKFLOW, revisionId: "000001-a4d" }));
    const tools = createMcpTools(new WorkflowsClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "workflows.projects.locations.workflows.get");
    if (!tool) {
      throw new Error("workflow get tool missing");
    }
    const result = await tool.handler({ path: { name: WORKFLOW } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${WORKFLOW}","revisionId":"000001-a4d"}`);
    expect(calls[0]?.url).toBe(`${BASE}/v1/${WORKFLOW}`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new WorkflowsClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("workflows.projects.locations.workflows.get");
    const invalid = await server.callTool(name, { path: { name: "../../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: WORKFLOW } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new WorkflowsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-workflows-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
