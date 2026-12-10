import { describe, expect, test } from "bun:test";
import { AirflowClient, AirflowApiError, ENDPOINTS, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP transport: records calls and replays scripted responses. */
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

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): AirflowClient {
  return new AirflowClient({
    baseUrl: "http://airflow.local/api/v1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("AirflowClient", () => {
  test("getDags issues an authenticated GET with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { dags: [{ dag_id: "example" }], total_entries: 1 }));
    const client = makeClient(fetch);
    const result = await client.getDags({ limit: 10, only_active: true, tags: ["etl", "daily"] });
    expect(result).toEqual({ dags: [{ dag_id: "example" }], total_entries: 1 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://airflow.local/api/v1/dags?limit=10&only_active=true&tags=etl&tags=daily");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("patchDag sends a JSON body to the templated DAG path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { dag_id: "example", is_paused: true }));
    const client = makeClient(fetch);
    const dag = await client.patchDag("example", { is_paused: true }, { update_mask: ["is_paused"] });
    expect(dag).toEqual({ dag_id: "example", is_paused: true });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe("http://airflow.local/api/v1/dags/example?update_mask=is_paused");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ is_paused: true });
  });

  test("getLog interpolates four path parameters including a numeric try number", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { content: "log line" }));
    const client = makeClient(fetch);
    const log = await client.getLog("dag 1", "run-1", "task-1", 2, { full_content: true });
    expect(log).toEqual({ content: "log line" });
    expect(calls[0]?.url).toBe(
      "http://airflow.local/api/v1/dags/dag%201/dagRuns/run-1/taskInstances/task-1/logs/2?full_content=true"
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { title: "unavailable" }) : jsonResponse(200, { version: "2.5.3" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const version = await client.getVersion();
    expect(version).toEqual({ version: "2.5.3" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces AirflowApiError with status and parsed RFC 7807 body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { type: "about:blank", title: "Not found", status: 404, detail: "DAG not found" }, { "Retry-After": "0" })
    );
    const client = makeClient(fetch);
    const err: unknown = await client.getDag("missing").catch((e: unknown) => e);
    expect(err instanceof AirflowApiError).toBe(true);
    const apiError = err as AirflowApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { detail: string }).detail).toBe("DAG not found");
  });

  test("deletePool accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deletePool("default_pool")).resolves.toBeNull();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("http://airflow.local/api/v1/pools/default_pool");
  });

  test("callOperation rejects unknown operation ids", () => {
    const client = makeClient(mockTransport(() => jsonResponse(200, {})).fetch);
    expect(() => client.callOperation("not_an_operation")).toThrow("Unknown operation");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("http://airflow.local/api/v1", "/dags/{dag_id}", { dag_id: "a/b" }, { limit: 5, offset: undefined });
    expect(url).toBe("http://airflow.local/api/v1/dags/a%2Fb?limit=5");
  });

  test("rejects traversal segments and non-http protocols", () => {
    expect(() => buildUrl("http://airflow.local/api/v1", "/dags/{dag_id}", { dag_id: "../../admin" })).toThrow();
    expect(() => buildUrl("file:///etc/passwd", "/health")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("http://airflow.local/api/v1", "/dags/{dag_id}/tasks/{task_id}", { dag_id: "a" })).toThrow(
      "Missing required path parameter: task_id"
    );
  });

  test("keeps CR and LF out of the resolved URL", () => {
    const url = buildUrl("http://airflow.local/api/v1", "/dags", undefined, { dag_id_pattern: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS).toHaveLength(ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_dag handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { dag_id: "example", is_paused: false }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_dag", { dag_id: "example" }, client);
    expect(result).toEqual({ dag_id: "example", is_paused: false });
    expect(calls[0]?.url).toBe("http://airflow.local/api/v1/dags/example");
  });

  test("post_pool handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "team_pool", slots: 8 }));
    const client = makeClient(fetch);
    const result = await callMcpTool("post_pool", { body: { name: "team_pool", slots: 8 } }, client);
    expect(result).toEqual({ name: "team_pool", slots: 8 });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "team_pool", slots: 8 });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_dag");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ dag_id: "example", unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ dag_id: "example" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const client = makeClient(mockTransport(() => jsonResponse(200, {})).fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("get_health handler is parameterless and authenticated", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { metadatabase: { status: "healthy" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_health", {}, client);
    expect(result).toEqual({ metadatabase: { status: "healthy" } });
    expect(calls[0]?.url).toBe("http://airflow.local/api/v1/health");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });
});
