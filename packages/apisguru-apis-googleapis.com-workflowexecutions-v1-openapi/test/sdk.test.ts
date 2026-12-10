import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WorkflowExecutionsClient,
  createClient,
  type FetchLike,
  type TriggerPubsubExecutionRequest,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

const executionName = "projects/p1/locations/us-central1/workflows/w1/executions/e1";
const workflowName = "projects/p1/locations/us-central1/workflows/w1";

const executionPayload = {
  name: executionName,
  state: "SUCCEEDED",
  argument: "{\"firstName\":\"FIRST\"}",
  result: "{\"ok\":true}",
  workflowRevisionId: "000001-abc",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the Workflow Executions API", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/{name}",
      "POST /v1/{name}:cancel",
      "GET /v1/{name}:exportData",
      "GET /v1/{parent}/callbacks",
      "GET /v1/{parent}/executions",
      "POST /v1/{parent}/executions",
      "GET /v1/{parent}/stepEntries",
      "POST /v1/{workflow}:triggerPubsubExecution",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("workflowexecutions."))).toBe(
      true
    );
  });
});

describe("WorkflowExecutionsClient", () => {
  test("getStepEntry resolves the step entry path and forwards the view query", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: `${executionName}/stepEntries/1`, entryId: "1", state: "STATE_SUCCEEDED" })
    );
    const client = new WorkflowExecutionsClient({ fetch });
    const entry = await client.getStepEntry(`${executionName}/stepEntries/1`, { view: "FULL" });
    expect(entry.entryId).toBe("1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://workflowexecutions.googleapis.com");
    expect(url.pathname).toBe(`/v1/${executionName}/stepEntries/1`);
    expect(url.searchParams.get("view")).toBe("FULL");
  });

  test("cancelExecution posts an empty JSON body to the :cancel suffix", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...executionPayload, state: "CANCELLED" }));
    const client = createClient({ fetch });
    const execution = await client.cancelExecution(executionName);
    expect(execution.state).toBe("CANCELLED");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("{}");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${executionName}:cancel`);
  });

  test("listExecutions maps camelCase params onto Google query names", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ executions: [executionPayload], nextPageToken: "next" })
    );
    const client = new WorkflowExecutionsClient({ fetch });
    const page = await client.listExecutions(workflowName, {
      filter: 'state="SUCCEEDED"',
      orderBy: "createTime desc",
      pageSize: 25,
      pageToken: "token",
      view: "BASIC",
      quotaUser: "quota",
      prettyPrint: true,
    });
    expect(page.executions).toHaveLength(1);
    expect(page.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${workflowName}/executions`);
    expect(url.searchParams.get("filter")).toBe('state="SUCCEEDED"');
    expect(url.searchParams.get("orderBy")).toBe("createTime desc");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("token");
    expect(url.searchParams.get("view")).toBe("BASIC");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("listCallbacks and listStepEntries hit their collection paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/callbacks")
        ? json({ callbacks: [{ name: `${executionName}/callback/c1`, method: "POST" }] })
        : json({ stepEntries: [{ entryId: "1" }], nextPageToken: "t", totalSize: 2 })
    );
    const client = new WorkflowExecutionsClient({ fetch });
    const callbacks = await client.listCallbacks(executionName, { pageSize: 5 });
    expect(callbacks.callbacks?.[0]?.method).toBe("POST");
    const entries = await client.listStepEntries(executionName, { skip: 1, pageSize: 10 });
    expect(entries.totalSize).toBe(2);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/v1/${executionName}/callbacks`,
      `/v1/${executionName}/stepEntries`,
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("skip")).toBe("1");
  });

  test("createExecution and exportExecutionData round-trip their payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":exportData")
        ? json({ data: "{\"execution\":{}}" })
        : json(executionPayload)
    );
    const client = new WorkflowExecutionsClient({ fetch });
    const created = await client.createExecution(workflowName, { argument: "{\"a\":1}" });
    expect(created.name).toBe(executionName);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ argument: "{\"a\":1}" });
    const exported = await client.exportExecutionData(executionName);
    expect(exported.data).toBe("{\"execution\":{}}");
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET"]);
  });

  test("triggerPubsubExecution posts the Pub/Sub envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(executionPayload));
    const client = new WorkflowExecutionsClient({ fetch });
    const body: TriggerPubsubExecutionRequest = {
      GCPCloudEventsMode: "__GCP_CloudEventsMode",
      subscription: "projects/p1/subscriptions/s1",
      message: { data: "aGVsbG8=", messageId: "m1", attributes: { source: "pubsub" } },
      deliveryAttempt: 2,
    };
    const execution = await client.triggerPubsubExecution(workflowName, body);
    expect(execution.workflowRevisionId).toBe("000001-abc");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.subscription).toBe("projects/p1/subscriptions/s1");
    expect(sent.message.data).toBe("aGVsbG8=");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${workflowName}:triggerPubsubExecution`);
  });

  test("rejects path traversal, missing params and unsupported protocols", async () => {
    const client = new WorkflowExecutionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listExecutions("../admin/executions")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.listExecutions(`${workflowName}/%2e%2e/secret`)).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.listExecutions("a//b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/{name}")).toThrow("Missing required path parameter");
    expect(() => new WorkflowExecutionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new WorkflowExecutionsClient({ baseUrl: "https://user:pass@example.test" }).buildUrl("/v1")
    ).toThrow("Credentials in the base URL are not allowed");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" })
        : json({ executions: [] })
    );
    const client = new WorkflowExecutionsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExecutions(workflowName)).resolves.toEqual({ executions: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries and never retries 404", async () => {
    const flaky = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const flakyClient = new WorkflowExecutionsClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await flakyClient.listExecutions(workflowName).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(flaky.calls).toHaveLength(2);

    const missing = mockFetch(() => json({ error: { message: "not found" } }, 404));
    const missingClient = new WorkflowExecutionsClient({ fetch: missing.fetch, maxRetries: 3 });
    await expect(missingClient.getStepEntry(`${executionName}/stepEntries/9`)).rejects.toThrow(
      "HTTP 404"
    );
    expect(missing.calls).toHaveLength(1);
  });

  test("rejects malformed JSON and CRLF header injection", async () => {
    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new WorkflowExecutionsClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client.listExecutions(workflowName)).rejects.toThrow("Malformed JSON response");

    const injected = new WorkflowExecutionsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.listExecutions(workflowName)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts the in-flight request when the caller signal fires", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new WorkflowExecutionsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listExecutions(workflowName, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("executions_list handler executes the SDK call with validated input", async () => {
    const { fetch, calls } = mockFetch(() => json({ executions: [executionPayload] }));
    const tools = createMcpTools(new WorkflowExecutionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "executions_list");
    if (!tool) {
      throw new Error("executions_list tool missing");
    }
    const result = await tool.handler({ parent: workflowName, pageSize: 1, view: "FULL" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain(executionName);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${workflowName}/executions`);
    expect(url.searchParams.get("pageSize")).toBe("1");
  });

  test("handlers reject invalid input before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new WorkflowExecutionsClient({ fetch }));
    const traversal = await server.callTool("executions_list", { parent: "../etc/passwd" });
    expect(traversal.isError).toBe(true);
    const missingField = await server.callTool("workflows_trigger_pubsub_execution", {
      workflow: workflowName,
    });
    expect(missingField.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const server = createMcpServer(new WorkflowExecutionsClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("executions_cancel", { name: executionName });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("callTool dispatches every tool and listTools covers the catalogue", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/stepEntries") ? json({ stepEntries: [] }) : json(executionPayload)
    );
    const server = createMcpServer(new WorkflowExecutionsClient({ fetch }));
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-workflowexecutions-v1-openapi");
    const entry = await server.callTool("step_entries_get", {
      name: `${executionName}/stepEntries/1`,
    });
    expect(entry.isError).toBeUndefined();
    const created = await server.callTool("executions_create", { parent: workflowName });
    expect(created.isError).toBeUndefined();
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(calls).toHaveLength(2);
  });
});
