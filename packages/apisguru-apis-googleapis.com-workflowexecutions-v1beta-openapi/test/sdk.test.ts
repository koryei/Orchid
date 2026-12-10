import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WorkflowExecutionsClient,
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

const BASE = "https://workflowexecutions.googleapis.com";
const EXECUTION_NAME = "projects/demo/locations/us-central1/workflows/flow/executions/exec-1";
const WORKFLOW_NAME = "projects/demo/locations/us-central1/workflows/flow";

describe("endpoint manifest", () => {
  test("covers the four OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("workflowexecutions.projects.locations.workflows.executions.get")).toEqual({
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "workflowexecutions.projects.locations.workflows.executions.get",
    });
    expect(byId.get("workflowexecutions.projects.locations.workflows.executions.cancel")?.method).toBe(
      "POST"
    );
    expect(byId.get("workflowexecutions.projects.locations.workflows.executions.list")?.path).toBe(
      "/v1beta/{parent}/executions"
    );
    expect(byId.get("workflowexecutions.projects.locations.workflows.executions.create")?.method).toBe(
      "POST"
    );
  });
});

describe("WorkflowExecutionsClient", () => {
  test("getExecution calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: EXECUTION_NAME, state: "SUCCEEDED" }));
    const client = new WorkflowExecutionsClient({ fetch });
    const execution = await client.getExecution(EXECUTION_NAME);
    expect(execution).toEqual({ name: EXECUTION_NAME, state: "SUCCEEDED" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1beta/${EXECUTION_NAME}`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listExecutions forwards pagination and view query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ executions: [], nextPageToken: "next" }));
    const client = createClient({ fetch });
    const page = await client.listExecutions(WORKFLOW_NAME, {
      pageSize: 25,
      pageToken: "tok",
      view: "FULL",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(page.nextPageToken).toBe("next");
    expect(url.pathname).toBe(`/v1beta/${WORKFLOW_NAME}/executions`);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("view")).toBe("FULL");
  });

  test("createExecution serialises the JSON body and cancel posts to the action path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: EXECUTION_NAME, state: "ACTIVE" }));
    const client = new WorkflowExecutionsClient({ fetch, accessToken: "test-token" });
    await client.createExecution(WORKFLOW_NAME, { argument: "{\"firstName\":\"FIRST\"}" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1beta/${WORKFLOW_NAME}/executions`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ argument: "{\"firstName\":\"FIRST\"}" });

    await client.cancelExecution(EXECUTION_NAME);
    const url = new URL(calls[1]?.url ?? "");
    expect(calls[1]?.method).toBe("POST");
    expect(url.pathname).toBe(`/v1beta/${EXECUTION_NAME}:cancel`);
    expect(calls[1]?.body).toBe("{}");
  });

  test("rejects path traversal, control characters and unknown operations", async () => {
    const client = new WorkflowExecutionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getExecution("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getExecution("projects/../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getExecution("projects/\u0000")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getExecution("projects/a b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("workflowexecutions.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1beta/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and resolves custom base paths", () => {
    expect(() =>
      new WorkflowExecutionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta/x")
    ).toThrow("Unsupported protocol");
    expect(
      new WorkflowExecutionsClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1beta/x").toString()
    ).toBe("https://example.test/api/v1beta/x");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "rate" }, 429, { "Retry-After": "0" })
        : json({ name: EXECUTION_NAME, state: "SUCCEEDED" })
    );
    const client = new WorkflowExecutionsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getExecution(EXECUTION_NAME)).resolves.toEqual({
      name: EXECUTION_NAME,
      state: "SUCCEEDED",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new WorkflowExecutionsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getExecution(EXECUTION_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: "missing" }, 404));
    const client = new WorkflowExecutionsClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.getExecution(EXECUTION_NAME)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new WorkflowExecutionsClient({ fetch: broken.fetch, maxRetries: 0 }).getExecution(EXECUTION_NAME)
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new WorkflowExecutionsClient({
        fetch,
        headers: { "X-Bad": "a\r\nInjected: 1" },
        maxRetries: 0,
      }).getExecution(EXECUTION_NAME)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new WorkflowExecutionsClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getExecution(
        EXECUTION_NAME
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
    const client = new WorkflowExecutionsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getExecution(EXECUTION_NAME, "BASIC", { signal: controller.signal })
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
      expect(
        tool.inputSchema.safeParse({ path: { name: EXECUTION_NAME }, query: { view: "FULL" } }).success
      ).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { name: "projects/../secret" } }).success).toBe(false);
    }
    expect(toolNameFor("workflowexecutions.projects.locations.workflows.executions.get")).toBe(
      "projects_locations_workflows_executions_get"
    );
    expect(toolNameFor("workflowexecutions.projects.locations.workflows.executions.cancel")).toBe(
      "projects_locations_workflows_executions_cancel"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: EXECUTION_NAME, state: "ACTIVE" }));
    const tools = createMcpTools(new WorkflowExecutionsClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.operationId === "workflowexecutions.projects.locations.workflows.executions.get"
    );
    if (!tool) {
      throw new Error("executions get tool missing");
    }
    const result = await tool.handler({ path: { name: EXECUTION_NAME } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${EXECUTION_NAME}","state":"ACTIVE"}`);
    expect(calls[0]?.url).toBe(`${BASE}/v1beta/${EXECUTION_NAME}`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new WorkflowExecutionsClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("workflowexecutions.projects.locations.workflows.executions.get");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: EXECUTION_NAME } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new WorkflowExecutionsClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-workflowexecutions-v1beta-openapi");
    expect(server.version).toBe("v1beta");
  });
});
