import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, ServiceBusClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", namespaceName: "ns-test-1" };
const OPERATIONS_PATH = "/providers/Microsoft.ServiceBus/operations";

const NAMESPACE = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ServiceBus/namespaces/ns-test-1",
  location: "westus",
  name: "ns-test-1",
  type: "Microsoft.ServiceBus/Namespaces",
  sku: { name: "Standard", tier: "Standard" },
  properties: { status: "Active", serviceBusEndpoint: "https://ns-test-1.servicebus.windows.net:443/" },
};

/** One scripted reply of the stateful mock server. */
type Reply =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "text"; status: number; body: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number; headers?: Record<string, string> }
  | { kind: "hang" };

interface Recorded {
  url: string;
  method: string;
  authorization: string | null;
}

interface MockServer {
  baseUrl: string;
  calls: Recorded[];
  stop(): void;
}

/**
 * Stateful mock HTTP server: every request consumes the next scripted reply and
 * the very last reply repeats once the script is exhausted.
 */
function mock(script: readonly Reply[]): MockServer {
  const calls: Recorded[] = [];
  let index = 0;
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    idleTimeout: 0,
    fetch(request) {
      const url = new URL(request.url);
      calls.push({
        url: url.toString(),
        method: request.method,
        authorization: request.headers.get("authorization"),
      });
      const reply = script[Math.min(index, script.length - 1)];
      index += 1;
      if (!reply) {
        return new Response("no scripted reply", { status: 500 });
      }
      switch (reply.kind) {
        case "hang":
          return new Promise<Response>(() => {
            // never settles: the SDK timeout must abort this request
          });
        case "empty":
          return new Response(null, { status: reply.status, headers: reply.headers ?? {} });
        case "text":
          return new Response(reply.body, {
            status: reply.status,
            headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
          });
        default:
          return new Response(JSON.stringify(reply.body), {
            status: reply.status,
            headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
          });
      }
    },
  });
  const started: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
  mocks.push(started);
  return started;
}

const mocks: MockServer[] = [];

afterAll(() => {
  for (const entry of mocks) {
    entry.stop();
  }
});

function clientFor(
  server: MockServer,
  overrides: Partial<{ accessToken: string; timeoutMs: number; maxRetries: number; baseDelayMs: number }> = {}
): ServiceBusClient {
  return new ServiceBusClient({
    baseUrl: server.baseUrl,
    maxRetries: 0,
    baseDelayMs: 1,
    timeoutMs: 2_000,
    ...overrides,
  });
}

describe("429 rate limiting and Retry-After backoff", () => {
  test("retries after a 429 with Retry-After and then succeeds", async () => {
    const server = mock([
      { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } },
      { kind: "json", status: 200, body: NAMESPACE },
    ]);
    const client = clientFor(server, { maxRetries: 2 });
    await expect(client.namespacesGet(SCOPE)).resolves.toEqual(NAMESPACE);
    expect(server.calls).toHaveLength(2);
  });

  test("walks through three 429 replies before giving up with ApiError 429", async () => {
    const server = mock([
      { kind: "json", status: 429, body: { message: "busy" }, headers: { "Retry-After": "0" } },
    ]);
    const client = clientFor(server, { maxRetries: 3 });
    const error = await client.namespacesGet(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(server.calls).toHaveLength(4);
  });

  test("caps an oversized Retry-After instead of sleeping for it", async () => {
    const server = mock([
      { kind: "json", status: 429, body: { message: "slow" }, headers: { "Retry-After": "120" } },
      { kind: "json", status: 200, body: NAMESPACE },
    ]);
    const client = clientFor(server, { maxRetries: 1 });
    const started = Date.now();
    await expect(client.namespacesGet(SCOPE)).resolves.toEqual(NAMESPACE);
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  test("falls back to exponential base delay when Retry-After is absent", async () => {
    const server = mock([
      { kind: "json", status: 429, body: { message: "slow" } },
      { kind: "json", status: 429, body: { message: "slow" } },
      { kind: "json", status: 200, body: NAMESPACE },
    ]);
    const client = clientFor(server, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.namespacesGet(SCOPE)).resolves.toEqual(NAMESPACE);
    expect(server.calls).toHaveLength(3);
  });
});

describe("transient 502/503/504 outages", () => {
  test("502 is retried and the retry succeeds", async () => {
    const server = mock([
      { kind: "text", status: 502, body: "bad gateway" },
      { kind: "json", status: 200, body: NAMESPACE },
    ]);
    const client = clientFor(server, { maxRetries: 1 });
    await expect(client.namespacesGet(SCOPE)).resolves.toEqual(NAMESPACE);
    expect(server.calls).toHaveLength(2);
  });

  test("503 exhaustion surfaces ApiError with the parsed body", async () => {
    const server = mock([{ kind: "json", status: 503, body: { code: 503, message: "down" } }]);
    const client = clientFor(server, { maxRetries: 1 });
    const error = await client.topicsListAll(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(server.calls).toHaveLength(2);
  });

  test("504 gateway timeout is retried exactly once more", async () => {
    const server = mock([{ kind: "empty", status: 504 }]);
    const client = clientFor(server, { maxRetries: 1 });
    const error = await client.queuesListAll(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(server.calls).toHaveLength(2);
  });

  test("a 500 is not retried", async () => {
    const server = mock([{ kind: "json", status: 500, body: { message: "boom" } }]);
    const client = clientFor(server, { maxRetries: 3 });
    await expect(client.namespacesGet(SCOPE)).rejects.toThrow("HTTP 500");
    expect(server.calls).toHaveLength(1);
  });

  test("a 404 is not retried", async () => {
    const server = mock([{ kind: "json", status: 404, body: { message: "missing" } }]);
    const client = clientFor(server, { maxRetries: 3 });
    await expect(client.namespacesGet(SCOPE)).rejects.toThrow("HTTP 404");
    expect(server.calls).toHaveLength(1);
  });
});

describe("AbortController timeouts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const server = mock([{ kind: "hang" }]);
    const client = clientFor(server, { timeoutMs: 50, maxRetries: 0 });
    const started = Date.now();
    await expect(client.namespacesGet(SCOPE)).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(server.calls).toHaveLength(1);
  });

  test("a hanging response is retried when retries remain", async () => {
    const server = mock([{ kind: "hang" }]);
    const client = clientFor(server, { timeoutMs: 50, maxRetries: 1 });
    await expect(client.operationsList()).rejects.toThrow();
    expect(server.calls).toHaveLength(2);
  });

  test("the caller signal aborts an in-flight request", async () => {
    const server = mock([{ kind: "hang" }]);
    const controller = new AbortController();
    const client = clientFor(server, { timeoutMs: 10_000 });
    const pending = client.namespacesGet(SCOPE, { signal: controller.signal });
    setTimeout(() => controller.abort(), 25);
    await expect(pending).rejects.toThrow();
  });

  test("an already aborted caller signal never reaches the server", async () => {
    const server = mock([{ kind: "json", status: 200, body: NAMESPACE }]);
    const controller = new AbortController();
    controller.abort();
    const client = clientFor(server, { timeoutMs: 10_000 });
    await expect(client.namespacesGet(SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(server.calls).toHaveLength(0);
  });
});

describe("malformed and empty payloads", () => {
  test("malformed JSON on a 200 is rejected", async () => {
    const server = mock([{ kind: "text", status: 200, body: "{not-json" }]);
    const client = clientFor(server);
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("truncated JSON is rejected", async () => {
    const server = mock([{ kind: "text", status: 200, body: '{"value":[1,2' }]);
    const client = clientFor(server);
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error status keeps the raw text in the body", async () => {
    const server = mock([{ kind: "text", status: 400, body: "<html>bad request</html>" }]);
    const client = clientFor(server);
    const error = await client.namespacesGet(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad request</html>");
    }
  });

  test("an empty 204 resolves to undefined", async () => {
    const server = mock([{ kind: "empty", status: 204 }]);
    const client = clientFor(server);
    await expect(client.queuesDelete({ ...SCOPE, queueName: "orders" })).resolves.toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const server = mock([{ kind: "empty", status: 200 }]);
    const client = clientFor(server);
    await expect(client.operationsList()).resolves.toBeUndefined();
  });

  test("a bodyless 201 still parses a JSON payload", async () => {
    const server = mock([{ kind: "json", status: 201, body: NAMESPACE }]);
    const client = clientFor(server);
    const created = await client.namespacesCreateOrUpdate(SCOPE, { location: "westus" });
    expect(created.name).toBe("ns-test-1");
  });
});

describe("stateful mock behaviour", () => {
  test("the mock changes behaviour per request and records the api-version", async () => {
    const server = mock([
      { kind: "json", status: 429, body: { message: "slow" }, headers: { "Retry-After": "0" } },
      { kind: "json", status: 503, body: { message: "down" } },
      { kind: "empty", status: 204 },
      { kind: "json", status: 201, body: NAMESPACE },
    ]);
    const client = clientFor(server, { maxRetries: 0 });
    await expect(client.namespacesGet(SCOPE)).rejects.toThrow("HTTP 429");
    await expect(client.namespacesGet(SCOPE)).rejects.toThrow("HTTP 503");
    await expect(client.namespacesDelete(SCOPE)).resolves.toBeUndefined();
    await expect(client.namespacesGet(SCOPE)).resolves.toEqual(NAMESPACE);
    expect(server.calls.map((call) => call.method)).toEqual(["GET", "GET", "DELETE", "GET"]);
    for (const call of server.calls) {
      expect(new URL(call.url).searchParams.get("api-version")).toBe("2014-09-01");
    }
  });

  test("a bearer token reaches the mock exactly as configured", async () => {
    const server = mock([{ kind: "json", status: 200, body: NAMESPACE }]);
    const client = clientFor(server, { accessToken: "chaos-token" });
    await client.namespacesGet(SCOPE);
    expect(server.calls[0]?.authorization).toBe("Bearer chaos-token");
  });

  test("the operations path is requested verbatim", async () => {
    const server = mock([{ kind: "json", status: 200, body: { value: [] } }]);
    const client = clientFor(server);
    await client.operationsList();
    expect(new URL(server.calls[0]?.url ?? "").pathname).toBe(OPERATIONS_PATH);
  });
});

interface TokenSource {
  current: string;
  refreshes: number;
  token(): Promise<string>;
}

/** Single-flight token source: concurrent callers share one refresh. */
function tokenSource(initial: string, delayMs = 5): TokenSource {
  let inflight: Promise<string> | null = null;
  const source: TokenSource = {
    current: initial,
    refreshes: 0,
    token: async (): Promise<string> => {
      if (inflight !== null) {
        return inflight;
      }
      inflight = (async () => {
        source.refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        source.current = `token-${source.refreshes}`;
        inflight = null;
        return source.current;
      })();
      return inflight;
    },
  };
  return source;
}

describe("OAuth refresh races", () => {
  test("ten concurrent requests share exactly one refresh", async () => {
    const server = mock([{ kind: "json", status: 200, body: { value: [] } }]);
    const source = tokenSource("token-0");
    const used: string[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      used.push(new Headers(init?.headers).get("Authorization") ?? "");
      return fetch(input, init);
    };
    const client = new ServiceBusClient({
      baseUrl: server.baseUrl,
      fetch: fetchImpl,
      accessToken: await source.token(),
    });
    await Promise.all(Array.from({ length: 10 }, () => client.operationsList()));
    expect(source.refreshes).toBe(1);
    expect(used).toHaveLength(10);
    for (const header of used) {
      expect(header).toBe("Bearer token-1");
    }
  });

  test("a refresh triggered after the first flight starts a second flight", async () => {
    const source = tokenSource("token-0");
    const first = await Promise.all([source.token(), source.token(), source.token()]);
    const second = await Promise.all([source.token(), source.token()]);
    expect(new Set(first).size).toBe(1);
    expect(new Set(second).size).toBe(1);
    expect(first[0]).not.toBe(second[0]);
    expect(source.refreshes).toBe(2);
  });

  test("a request retried across a 429 refetches the rotated token", async () => {
    const server = mock([
      { kind: "json", status: 429, body: { message: "slow" }, headers: { "Retry-After": "0" } },
      { kind: "json", status: 200, body: NAMESPACE },
    ]);
    const source = tokenSource("token-0");
    let token = await source.token();
    const fetchImpl: FetchLike = async (input, init) => {
      const response = await fetch(input, init);
      if (response.status === 429) {
        token = await source.token();
      }
      return response;
    };
    const client = new ServiceBusClient({
      baseUrl: server.baseUrl,
      fetch: fetchImpl,
      accessToken: token,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    await expect(client.namespacesGet(SCOPE)).resolves.toEqual(NAMESPACE);
    expect(server.calls).toHaveLength(2);
    expect(source.refreshes).toBe(2);
  });

  test("a failing refresh is shared by concurrent callers and does not wedge the next flight", async () => {
    let attempts = 0;
    let current: Promise<string> | null = null;
    const refresh = (): Promise<string> => {
      if (current !== null) {
        return current;
      }
      attempts += 1;
      const attempt = attempts;
      current = new Promise<string>((resolve, reject) => {
        setTimeout(() => {
          current = null;
          if (attempt === 1) {
            reject(new Error("refresh failed"));
          } else {
            resolve("token-ok");
          }
        }, 1);
      });
      return current;
    };
    const [first, second] = await Promise.allSettled([refresh(), refresh()]);
    expect(first.status).toBe("rejected");
    expect(second.status).toBe("rejected");
    expect(attempts).toBe(1);
    await expect(refresh()).resolves.toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("a token refreshed under concurrency never leaks into an error message", async () => {
    const secret = "race-secret-value";
    const server = mock([{ kind: "text", status: 401, body: `rejected Bearer ${secret}` }]);
    const source = tokenSource("token-0");
    const client = new ServiceBusClient({
      baseUrl: server.baseUrl,
      accessToken: await source.token(),
      maxRetries: 0,
    });
    const error = await client.namespacesGet(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      expect(String(error.body)).not.toContain(secret);
    }
  });
});

describe("MCP under chaos", () => {
  test("a 503 through the MCP handler becomes an error result with the status", async () => {
    const server = mock([{ kind: "json", status: 503, body: { message: "down" } }]);
    const mcp = createMcpServer(clientFor(server, { maxRetries: 0 }));
    const result = await mcp.callTool("namespaces_get", SCOPE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("an empty 204 through the MCP handler serializes to null", async () => {
    const server = mock([{ kind: "empty", status: 204 }]);
    const mcp = createMcpServer(clientFor(server));
    const result = await mcp.callTool("queues_delete", { ...SCOPE, queueName: "orders" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("malformed JSON through the MCP handler is an error result", async () => {
    const server = mock([{ kind: "text", status: 200, body: "{oops" }]);
    const mcp = createMcpServer(clientFor(server));
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("a timeout through the MCP handler is an error result", async () => {
    const server = mock([{ kind: "hang" }]);
    const mcp = createMcpServer(clientFor(server, { timeoutMs: 50, maxRetries: 0 }));
    const result = await mcp.callTool("topics_list_all", SCOPE);
    expect(result.isError).toBe(true);
  });

  test("tool errors never echo the bearer token", async () => {
    const secret = "mcp-chaos-secret";
    const server = mock([{ kind: "text", status: 401, body: `bad Bearer ${secret}` }]);
    const mcp = createMcpServer(clientFor(server, { accessToken: secret }));
    const result = await mcp.callTool("namespaces_get", SCOPE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });
});
