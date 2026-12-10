import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1/services/{serviceName}:allocateQuota",
      "POST /v1/services/{serviceName}:check",
      "POST /v1/services/{serviceName}:report",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("check encodes the service name and posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ operationId: "op-1", serviceConfigId: "cfg" }));
    const client = new OrchidClient({ fetch });
    const result = await client.check("pubsub.googleapis.com", {
      operation: { operationId: "op-1", startTime: "2024-01-01T00:00:00Z" },
      skipActivationCheck: true,
    });
    expect(result.operationId).toBe("op-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://servicecontrol.googleapis.com/v1/services/pubsub.googleapis.com:check");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      operation: { operationId: "op-1", startTime: "2024-01-01T00:00:00Z" },
      skipActivationCheck: true,
    });
  });

  test("allocateQuota forwards the allocate operation and the API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ operationId: "op-2", quotaMetrics: [] }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.allocateQuota("storage.googleapis.com", {
      allocateOperation: { operationId: "op-2", quotaMode: "NORMAL" },
    });
    expect(result.operationId).toBe("op-2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/services/storage.googleapis.com:allocateQuota");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      allocateOperation: { operationId: "op-2", quotaMode: "NORMAL" },
    });
  });

  test("report sends an operations array and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ reportErrors: [{ operationId: "op-3" }] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/", accessToken: "tok-123" });
    const result = await client.report("pubsub.googleapis.com", {
      operations: [{ operationId: "op-3", consumerId: "project:p" }],
    });
    expect(result.reportErrors?.length).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/services/pubsub.googleapis.com:report");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.check("svc")).rejects.toThrow("CRLF");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ operationId: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.check("svc")).resolves.toEqual({ operationId: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.report("svc").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.allocateQuota("svc")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.check("svc")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.check("svc", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/services/x:check")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /v1/services/{serviceName}:allocateQuota",
      "POST /v1/services/{serviceName}:check",
      "POST /v1/services/{serviceName}:report",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("check tool executes the SDK call and serialises the result", async () => {
    const { fetch } = mockFetch(() => json({ operationId: "op-9" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "check");
    if (!tool) {
      throw new Error("check tool missing");
    }
    const result = await tool.handler({ serviceName: "pubsub.googleapis.com", body: { operation: {} } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"operationId\":\"op-9\"}");
  });

  test("tools validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("report", { serviceName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("allocate_quota", { serviceName: "svc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
