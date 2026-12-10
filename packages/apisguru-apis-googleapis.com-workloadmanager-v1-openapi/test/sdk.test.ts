import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WorkloadManagerClient,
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

const BASE = "https://workloadmanager.googleapis.com";
const PARENT = "projects/demo/locations/us-central1";

describe("endpoint manifest", () => {
  test("covers every path and method of the OpenAPI document", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual([
      "POST /v1/{location}/insights:writeInsight",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "POST /v1/{name}/executions:run",
      "GET /v1/{name}/locations",
      "GET /v1/{name}/operations",
      "POST /v1/{name}:cancel",
      "GET /v1/{parent}/evaluations",
      "POST /v1/{parent}/evaluations",
      "GET /v1/{parent}/executions",
      "GET /v1/{parent}/results",
      "GET /v1/{parent}/rules",
      "GET /v1/{parent}/scannedResources",
      "GET /v1/{parent}/workloadProfiles",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("workloadmanager."))).toBe(true);
  });
});

describe("WorkloadManagerClient", () => {
  test("getWorkloadProfile calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "profile" }));
    const client = new WorkloadManagerClient({ fetch });
    const profile = await client.getWorkloadProfile(`${PARENT}/workloadProfiles/wp1`);
    expect(profile).toEqual({ name: "profile" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/locations/us-central1/workloadProfiles/wp1`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and omits empty values", async () => {
    const { fetch, calls } = mockFetch(() => json({ evaluations: [] }));
    const client = createClient({ fetch });
    await client.call("workloadmanager.projects.locations.evaluations.list", {
      path: { parent: PARENT },
      query: { pageSize: 25, filter: "state=ACTIVE", orderBy: undefined, pageToken: "" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/locations/us-central1/evaluations");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("filter")).toBe("state=ACTIVE");
    expect(url.searchParams.has("orderBy")).toBe(false);
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() serialises JSON bodies and bearer tokens for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op1", done: false }));
    const client = new WorkloadManagerClient({ fetch, accessToken: "test-token" });
    const operation = await client.runExecution(`${PARENT}/evaluations/e1/executions/x1`, {
      executionId: "x2",
    });
    expect(operation.done).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      `${BASE}/v1/projects/demo/locations/us-central1/evaluations/e1/executions/x1/executions:run`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ executionId: "x2" });
  });

  test("writeInsight posts to the location-scoped insight endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WorkloadManagerClient({ fetch });
    await client.writeInsight("projects/demo/locations/us-central1", {
      insight: { instanceId: "vm-1" },
      requestId: "req-1",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/locations/us-central1/insights:writeInsight`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      insight: { instanceId: "vm-1" },
      requestId: "req-1",
    });
  });

  test("rejects path traversal, empty segments and unknown operations", async () => {
    const client = new WorkloadManagerClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("workloadmanager.projects.locations.workloadProfiles.get", {
        path: { name: "projects/p1/../../secret" },
      })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("workloadmanager.projects.locations.workloadProfiles.get", {
        path: { name: "projects//locations" },
      })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("workloadmanager.projects.locations.workloadProfiles.get", {
        path: { name: "projects/%2e%2e" },
      })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("workloadmanager.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps requests same-origin", () => {
    expect(() =>
      new WorkloadManagerClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/{name}", { name: "a" })
    ).toThrow("Unsupported protocol");
    expect(
      new WorkloadManagerClient({ baseUrl: "https://example.test/api" })
        .buildUrl("/v1/{name}", { name: "a" })
        .toString()
    ).toBe("https://example.test/api/v1/a");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new WorkloadManagerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRules(PARENT)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new WorkloadManagerClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLocations(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new WorkloadManagerClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations(PARENT)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new WorkloadManagerClient({ fetch, maxRetries: 0 });
    await expect(client.listWorkloadProfiles(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new WorkloadManagerClient({
        fetch,
        headers: { "X-Bad": "a\r\nInjected: 1" },
        maxRetries: 0,
      }).listRules(PARENT)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new WorkloadManagerClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listRules(PARENT)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new WorkloadManagerClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listRules(PARENT, { signal: controller.signal })).rejects.toThrow("aborted");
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
    const getTool = MCP_TOOLS.find(
      (tool) => tool.operationId === "workloadmanager.projects.locations.workloadProfiles.get"
    );
    expect(getTool?.inputSchema.safeParse({ path: { name: "projects/p/locations/l" } }).success).toBe(true);
    expect(getTool?.inputSchema.safeParse({ path: { name: "projects/../secret" } }).success).toBe(false);
    expect(getTool?.inputSchema.safeParse({ path: {} }).success).toBe(false);
    expect(toolNameFor("workloadmanager.projects.locations.evaluations.list")).toBe(
      "projects_locations_evaluations_list"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ rules: [], nextPageToken: "t1" }));
    const tools = createMcpTools(new WorkloadManagerClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.operationId === "workloadmanager.projects.locations.rules.list"
    );
    if (!tool) {
      throw new Error("rules list tool missing");
    }
    const result = await tool.handler({ path: { parent: PARENT }, query: { pageSize: 1 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"rules\":[],\"nextPageToken\":\"t1\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/locations/us-central1/rules?pageSize=1`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new WorkloadManagerClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("workloadmanager.projects.locations.workloadProfiles.get");
    const invalid = await server.callTool(name, { path: { name: "projects/../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, {
      path: { name: "projects/p/locations/l/workloadProfiles/w" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new WorkloadManagerClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-workloadmanager-v1-openapi");
    expect(server.version).toBe("v1");
    expect(server.tools).toHaveLength(SDK_ENDPOINTS.length);
  });
});
