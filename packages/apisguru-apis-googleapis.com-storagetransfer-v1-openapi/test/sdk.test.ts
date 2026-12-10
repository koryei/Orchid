import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StorageTransferClient,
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

const BASE = "https://storagetransfer.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every OpenAPI path and method exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(15);
    expect(keys.has("GET /v1/googleServiceAccounts/{projectId}")).toBe(true);
    expect(keys.has("POST /v1/transferJobs")).toBe(true);
    expect(keys.has("DELETE /v1/{jobName}")).toBe(true);
    expect(keys.has("PATCH /v1/{jobName}")).toBe(true);
    expect(keys.has("POST /v1/{jobName}:run")).toBe(true);
    expect(keys.has("POST /v1/{name}:resume")).toBe(true);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.startsWith("storagetransfer.")).toBe(true);
    }
  });
});

describe("StorageTransferClient", () => {
  test("getGoogleServiceAccount calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ accountEmail: "svc@example.test", subjectId: "1" }));
    const client = new StorageTransferClient({ fetch });
    const account = await client.getGoogleServiceAccount("demo");
    expect(account).toEqual({ accountEmail: "svc@example.test", subjectId: "1" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/googleServiceAccounts/demo`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and keeps resource names in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ transferJobs: [] }));
    const client = createClient({ fetch });
    await client.call("storagetransfer.transferJobs.list", {
      query: { filter: "{\"projectId\":\"demo\"}", pageSize: 25, pageToken: undefined, prettyPrint: true },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/transferJobs");
    expect(url.searchParams.get("filter")).toBe("{\"projectId\":\"demo\"}");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.has("pageToken")).toBe(false);

    await client.call("storagetransfer.transferJobs.get", {
      path: { jobName: "transferJobs/12345" },
      query: { projectId: "demo" },
    });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/transferJobs/12345");
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "transferJobs/1" }));
    const client = new StorageTransferClient({ fetch, accessToken: "test-token" });
    await client.createTransferJob({ projectId: "demo", status: "ENABLED" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ projectId: "demo", status: "ENABLED" });
  });

  test("typed helpers send required query parameters and API keys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new StorageTransferClient({ fetch, apiKey: "k-123" });
    await client.deleteTransferJob("transferJobs/7", "demo");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v1/transferJobs/7");
    expect(url.searchParams.get("projectId")).toBe("demo");
    expect(url.searchParams.get("key")).toBe("k-123");
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new StorageTransferClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("storagetransfer.transferJobs.get", { path: { jobName: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("storagetransfer.transferJobs.get", { path: { jobName: "transferJobs/../../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("storagetransfer.transferJobs.get", { path: { jobName: "transferJobs%2f1" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("storagetransfer.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{jobName}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps a same-origin base path", () => {
    expect(() => new StorageTransferClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/transferJobs")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new StorageTransferClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/transferJobs").toString()
    ).toBe("https://example.test/api/v1/transferJobs");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new StorageTransferClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getGoogleServiceAccount("demo")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new StorageTransferClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getGoogleServiceAccount("demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new StorageTransferClient({ fetch, maxRetries: 3 });
    await expect(client.getGoogleServiceAccount("demo")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new StorageTransferClient({ fetch, maxRetries: 0 });
    await expect(client.getGoogleServiceAccount("demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new StorageTransferClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getGoogleServiceAccount(
        "demo"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new StorageTransferClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getGoogleServiceAccount("demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new StorageTransferClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getGoogleServiceAccount("demo", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { jobName: "transferJobs/1" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { jobName: "../etc/passwd" } }).success).toBe(false);
    }
    expect(toolNameFor("storagetransfer.transferJobs.get")).toBe("transfer_jobs_get");
    expect(toolNameFor("storagetransfer.projects.agentPools.list")).toBe("projects_agent_pools_list");
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "transferJobs/1", status: "ENABLED" }));
    const tools = createMcpTools(new StorageTransferClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "storagetransfer.transferJobs.get");
    if (!tool) {
      throw new Error("transferJobs get tool missing");
    }
    const result = await tool.handler({ path: { jobName: "transferJobs/1" }, query: { projectId: "demo" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"transferJobs/1\",\"status\":\"ENABLED\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/transferJobs/1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("projectId")).toBe("demo");
  });

  test("handler posts JSON bodies through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const tools = createMcpTools(new StorageTransferClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "storagetransfer.transferOperations.pause");
    if (!tool) {
      throw new Error("pause tool missing");
    }
    const result = await tool.handler({ path: { name: "transferOperations/1" }, body: { reason: "maintenance" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/transferOperations/1:pause");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ reason: "maintenance" });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new StorageTransferClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("storagetransfer.transferJobs.get");
    const invalid = await server.callTool(name, { path: { jobName: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { jobName: "transferJobs/1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new StorageTransferClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-storagetransfer-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
