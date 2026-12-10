import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const samples: Record<string, string> = {
  bucketKey: "bucket1",
  testId: "test1",
  stepId: "step1",
  environmentId: "env1",
  teamId: "team1",
  messageId: "msg1",
};

function expectedPath(template: string): string {
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => samples[name] ?? "");
}

type Caller = (client: OrchidClient) => Promise<unknown>;

const callers: Record<string, Caller> = {
  "GET /account": (c) => c.getAccount(),
  "GET /buckets": (c) => c.listBuckets(),
  "POST /buckets": (c) => c.createBucket({ name: "b", team_id: "t" }),
  "GET /buckets/{bucketKey}": (c) => c.getBucket({ bucketKey: "bucket1" }),
  "DELETE /buckets/{bucketKey}": (c) => c.deleteBucket({ bucketKey: "bucket1" }),
  "GET /buckets/{bucketKey}/environments": (c) => c.listSharedEnvironments({ bucketKey: "bucket1" }),
  "POST /buckets/{bucketKey}/environments": (c) =>
    c.createSharedEnvironment({ bucketKey: "bucket1" }, { name: "env" }),
  "PUT /buckets/{bucketKey}/environments/{environmentId}": (c) =>
    c.updateSharedEnvironment({ bucketKey: "bucket1", environmentId: "env1" }, { name: "env" }),
  "GET /buckets/{bucketKey}/errors": (c) => c.listBucketErrors({ bucketKey: "bucket1" }),
  "GET /buckets/{bucketKey}/messages": (c) => c.listBucketMessages({ bucketKey: "bucket1" }),
  "DELETE /buckets/{bucketKey}/messages": (c) => c.clearBucketMessages({ bucketKey: "bucket1" }),
  "POST /buckets/{bucketKey}/messages": (c) =>
    c.createMessage({ bucketKey: "bucket1" }, { request: { method: "GET" } }),
  "GET /buckets/{bucketKey}/messages/{messageId}": (c) =>
    c.getMessage({ bucketKey: "bucket1", messageId: "msg1" }),
  "GET /buckets/{bucketKey}/tests": (c) => c.listTests({ bucketKey: "bucket1" }),
  "POST /buckets/{bucketKey}/tests": (c) => c.createTest({ bucketKey: "bucket1" }, { name: "t" }),
  "GET /buckets/{bucketKey}/tests/{testId}": (c) => c.getTest({ bucketKey: "bucket1", testId: "test1" }),
  "PUT /buckets/{bucketKey}/tests/{testId}": (c) =>
    c.updateTest({ bucketKey: "bucket1", testId: "test1" }, { name: "t" }),
  "DELETE /buckets/{bucketKey}/tests/{testId}": (c) =>
    c.deleteTest({ bucketKey: "bucket1", testId: "test1" }),
  "GET /buckets/{bucketKey}/tests/{testId}/environments": (c) =>
    c.listTestEnvironments({ bucketKey: "bucket1", testId: "test1" }),
  "POST /buckets/{bucketKey}/tests/{testId}/environments": (c) =>
    c.createTestEnvironment({ bucketKey: "bucket1", testId: "test1" }, { name: "env" }),
  "PUT /buckets/{bucketKey}/tests/{testId}/environments/{environmentId}": (c) =>
    c.updateTestEnvironment(
      { bucketKey: "bucket1", testId: "test1", environmentId: "env1" },
      { name: "env" }
    ),
  "GET /buckets/{bucketKey}/tests/{testId}/metrics": (c) =>
    c.getTestMetrics({ bucketKey: "bucket1", testId: "test1" }),
  "GET /buckets/{bucketKey}/tests/{testId}/steps": (c) =>
    c.listTestSteps({ bucketKey: "bucket1", testId: "test1" }),
  "POST /buckets/{bucketKey}/tests/{testId}/steps": (c) =>
    c.createTestStep({ bucketKey: "bucket1", testId: "test1" }, { step_type: "request" }),
  "PUT /buckets/{bucketKey}/tests/{testId}/steps/{stepId}": (c) =>
    c.updateTestStep(
      { bucketKey: "bucket1", testId: "test1", stepId: "step1" },
      { step_type: "request" }
    ),
  "DELETE /buckets/{bucketKey}/tests/{testId}/steps/{stepId}": (c) =>
    c.deleteTestStep({ bucketKey: "bucket1", testId: "test1", stepId: "step1" }),
  "GET /teams/{teamId}/agents": (c) => c.listTeamAgents({ teamId: "team1" }),
  "GET /teams/{teamId}/integrations": (c) => c.listTeamIntegrations({ teamId: "team1" }),
  "GET /teams/{teamId}/people": (c) => c.listTeamPeople({ teamId: "team1" }),
};

describe("SDK endpoint manifest", () => {
  test("covers all 29 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(29);
    expect(keys).toContain("GET /buckets/{bucketKey}/tests/{testId}/steps");
    expect(keys).toContain("DELETE /buckets/{bucketKey}/messages");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("every declared endpoint is callable and targets the documented method and path", async () => {
    for (const entry of SDK_ENDPOINTS) {
      const key = `${entry.method} ${entry.path}`;
      const caller = callers[key];
      if (!caller) {
        throw new Error(`no caller wired for ${key}`);
      }
      const { fetch, calls } = mockFetch(() => json({ ok: true }));
      const client = new OrchidClient({ fetch, maxRetries: 0 });
      await caller(client);
      expect(calls).toHaveLength(1);
      const call = calls[0];
      if (!call) {
        throw new Error(`no request recorded for ${key}`);
      }
      expect(call.method).toBe(entry.method);
      expect(new URL(call.url).pathname).toBe(expectedPath(entry.path));
      expect(new URL(call.url).origin).toBe("https://api.runscope.com");
    }
  });

  test("encodes path parameters and rejects empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getBucket({ bucketKey: "a b/c" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/buckets/a%20b%2Fc");
    await expect(client.getBucket({ bucketKey: "" })).rejects.toThrow("must not be empty");
  });

  test("forwards count/since/before query filters for message listings", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = createClient({ fetch });
    await client.listBucketMessages({ bucketKey: "bucket1", count: 10, since: 100, before: 200 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("count")).toBe("10");
    expect(url.searchParams.get("since")).toBe("100");
    expect(url.searchParams.get("before")).toBe("200");
    expect(url.searchParams.has("bucketKey")).toBe(false);
  });

  test("sends the OAuth bearer token and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ key: "bucket1" }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    await client.createBucket({ name: "My bucket", team_id: "team1" });
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(call.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ name: "My bucket", team_id: "team1" });
  });

  test("returns undefined for 204 No Content responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteBucket({ bucketKey: "bucket1" })).resolves.toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBuckets()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBuckets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAccount()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBuckets()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAccount({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks header injection and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.getAccount()).rejects.toThrow("Invalid CRLF sequence");
    const insecure = new OrchidClient({ fetch, baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/account")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(29);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_buckets handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ data: [{ key: "bucket1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_buckets");
    if (!tool) {
      throw new Error("list_buckets tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"data\":[{\"key\":\"bucket1\"}]}");
  });

  test("create_bucket validates its input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({ key: "bucket1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_bucket", { name: "only-name" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("create_bucket", { name: "b", team_id: "t" });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("HTTP failures surface as tool errors prefixed with the status", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_test", { bucketKey: "bucket1", testId: "test1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(29);
  });

  test("nested environment payloads are validated strictly", async () => {
    const { fetch } = mockFetch(() => json({ id: "env1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bad = await server.callTool("create_shared_environment", {
      bucketKey: "bucket1",
      environment: {},
    });
    expect(bad.isError).toBe(true);
    const good = await server.callTool("create_shared_environment", {
      bucketKey: "bucket1",
      environment: { name: "prod", regions: ["us1"] },
    });
    expect(good.isError).toBeUndefined();
  });
});
