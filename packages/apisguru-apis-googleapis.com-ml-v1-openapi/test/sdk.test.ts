import { describe, expect, test } from "bun:test";
import { ApiError, MlClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const BASE = "https://ml.googleapis.com";

describe("endpoint manifest", () => {
  test("lists every operation with method, path and operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("ml.projects.operations.get")).toEqual({
      method: "GET",
      path: "/v1/{name}",
      operationId: "ml.projects.operations.get",
    });
    expect(byId.get("ml.projects.models.versions.delete")?.method).toBe("DELETE");
    expect(byId.get("ml.projects.locations.studies.trials.addMeasurement")?.path).toBe(
      "/v1/{name}:addMeasurement"
    );
    expect(byId.get("ml.projects.models.setIamPolicy")?.method).toBe("POST");
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("MlClient", () => {
  test("listModels calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ models: [{ name: "demo" }] }));
    const client = new MlClient({ fetch });
    const result = await client.listModels("projects/demo");
    expect(result).toEqual({ models: [{ name: "demo" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/models`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() keeps nested resource names and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobs: [] }));
    const client = createClient({ fetch });
    await client.call("ml.projects.jobs.list", {
      path: { parent: "projects/demo" },
      query: { pageSize: 10, filter: "state:SUCCEEDED", pageToken: "", missing: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/jobs");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("state:SUCCEEDED");
    expect(url.searchParams.has("pageToken")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
  });

  test("call() serialises JSON bodies and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobId: "job-1" }));
    const client = new MlClient({ fetch, accessToken: "test-token" });
    await client.createJob("projects/demo", { jobId: "job-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/jobs`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ jobId: "job-1" });
  });

  test("rejects path traversal, missing parameters and unknown operations", async () => {
    const client = new MlClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("ml.projects.operations.get", { path: { name: "../secret" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(
      client.call("ml.projects.operations.get", { path: { name: "projects/../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(client.call("ml.projects.operations.get", { path: { name: "a\\b" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.endpoint("ml.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the base path prefix", () => {
    expect(() => new MlClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/projects")).toThrow(
      "Unsupported protocol"
    );
    expect(new MlClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/projects").toString()).toBe(
      "https://example.test/api/v1/projects"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new MlClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("operations/1")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new MlClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation("operations/1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new MlClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("operations/1")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MlClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation("operations/1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new MlClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getOperation("o/1")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new MlClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getOperation("o/1")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MlClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("o/1", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: "projects/demo/models/m" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { name: "../secret" } }).success).toBe(false);
    }
    expect(toolNameFor("ml.projects.locations.studies.trials.checkEarlyStoppingState")).toBe(
      "projects_locations_studies_trials_check_early_stopping_state"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ serviceAccount: "sa@demo.iam.gserviceaccount.com" }));
    const tools = createMcpTools(new MlClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "ml.projects.getConfig");
    if (!tool) {
      throw new Error("getConfig tool missing");
    }
    const result = await tool.handler({ path: { name: "projects/demo" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"serviceAccount":"sa@demo.iam.gserviceaccount.com"}');
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo:getConfig`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new MlClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("ml.projects.getConfig");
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
    const server = createMcpServer(new MlClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-ml-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
