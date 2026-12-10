import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, WorkflowsApiError, WorkflowsClient, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP transport recording every call and replaying scripted responses. */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(fetchImpl: typeof globalThis.fetch, extra: { maxRetries?: number; baseDelayMs?: number } = {}): WorkflowsClient {
  return new WorkflowsClient({
    baseUrl: "https://workflows.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("WorkflowsClient", () => {
  test("getWorkflow issues a bearer-authenticated GET on the workflow resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/p/locations/l/workflows/wf", state: "ACTIVE" }));
    const client = makeClient(fetch);
    const workflow = await client.getWorkflow("projects/p/locations/l/workflows/wf");
    expect(workflow.state).toBe("ACTIVE");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://workflows.googleapis.com/v1beta/projects/p/locations/l/workflows/wf");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createWorkflow posts a JSON body with the workflowId query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const operation = await client.createWorkflow(
      "projects/p/locations/l",
      { description: "demo", sourceContents: "main:\n  steps: []" },
      { workflowId: "wf1" }
    );
    expect(operation.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://workflows.googleapis.com/v1beta/projects/p/locations/l/workflows?workflowId=wf1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ description: "demo", sourceContents: "main:\n  steps: []" });
  });

  test("updateWorkflow patches with an updateMask and returns the long-running operation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-2", done: true }));
    const client = makeClient(fetch);
    const operation = await client.updateWorkflow(
      "projects/p/locations/l/workflows/wf",
      { description: "updated" },
      { updateMask: "description" }
    );
    expect(operation.done).toBe(true);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(
      "https://workflows.googleapis.com/v1beta/projects/p/locations/l/workflows/wf?updateMask=description"
    );
  });

  test("deleteWorkflow sends DELETE and tolerates an empty response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteWorkflow("projects/p/locations/l/workflows/wf")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://workflows.googleapis.com/v1beta/projects/p/locations/l/workflows/wf");
  });

  test("listWorkflows forwards filter, orderBy and paging query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { workflows: [{ name: "wf-a" }], nextPageToken: "tok" }));
    const client = makeClient(fetch);
    const page = await client.listWorkflows("projects/p/locations/l", { filter: "state=ACTIVE", orderBy: "name desc", pageSize: 2 });
    expect(page.nextPageToken).toBe("tok");
    expect(page.workflows).toHaveLength(1);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1beta/projects/p/locations/l/workflows");
    expect(url.searchParams.get("filter")).toBe("state=ACTIVE");
    expect(url.searchParams.get("orderBy")).toBe("name desc");
    expect(url.searchParams.get("pageSize")).toBe("2");
  });

  test("listLocations and listOperations hit their collection paths", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(200, { locations: [{ locationId: "us-central1" }] }) : jsonResponse(200, { operations: [] })
    );
    const client = makeClient(fetch);
    const locations = await client.listLocations("projects/p", { pageToken: "t1" });
    expect(locations.locations).toHaveLength(1);
    const operations = await client.listOperations("projects/p", { filter: "done=true" });
    expect(operations.operations).toEqual([]);
    expect(calls[0]?.url).toBe("https://workflows.googleapis.com/v1beta/projects/p/locations?pageToken=t1");
    expect(calls[1]?.url).toBe("https://workflows.googleapis.com/v1beta/projects/p/operations?filter=done%3Dtrue");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { name: "wf" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const workflow = await client.getWorkflow("projects/p/locations/l/workflows/wf");
    expect(workflow.name).toBe("wf");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a WorkflowsApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: 404, message: "Workflow not found", status: "NOT_FOUND" } }));
    const client = makeClient(fetch);
    const err = await client.getWorkflow("projects/p/locations/l/workflows/missing").catch((e: unknown) => e);
    expect(err instanceof WorkflowsApiError).toBe(true);
    const apiError = err as WorkflowsApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Workflow not found");
  });

  test("refreshes the access token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new WorkflowsClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listLocations("projects/p");
    await client.listLocations("projects/p");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("appends the configured apiKey as the key query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { workflows: [] }));
    const client = new WorkflowsClient({ fetch, maxRetries: 0, apiKey: "abc123" });
    await client.listWorkflows("projects/p/locations/l");
    expect(new URL(String(calls[0]?.url)).searchParams.get("key")).toBe("abc123");
  });
});

describe("buildUrl", () => {
  test("keeps resource-name slashes while encoding each segment", () => {
    const url = buildUrl("https://workflows.googleapis.com", "/v1beta/{name}", { name: "projects/p 1/locations/l" }, { alt: "json" });
    expect(url).toBe("https://workflows.googleapis.com/v1beta/projects/p%201/locations/l?alt=json");
  });

  test("rejects path traversal segments", () => {
    expect(() => buildUrl("https://workflows.googleapis.com", "/v1beta/{name}", { name: "projects/../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1beta/x")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://workflows.googleapis.com", "/v1beta/{name}")).toThrow("Missing required path parameter");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_workflow handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "wf" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_workflow", { name: "projects/p/locations/l/workflows/wf" }, client);
    expect(result).toEqual({ name: "wf" });
    expect(calls[0]?.url).toBe("https://workflows.googleapis.com/v1beta/projects/p/locations/l/workflows/wf");
  });

  test("create_workflow handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-9" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_workflow",
      { parent: "projects/p/locations/l", body: { description: "new" }, query: { workflowId: "wf2" } },
      client
    );
    expect(result).toEqual({ name: "operations/op-9" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ description: "new" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_workflow");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/p", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/../secrets" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/p/locations/l" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-workflows-v1beta-openapi", "test"))).toBe(true);
  });
});
