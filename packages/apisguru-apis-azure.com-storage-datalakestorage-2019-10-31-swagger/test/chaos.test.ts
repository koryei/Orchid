import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, DataLakeStorageClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  authorization: string | null;
  at: number;
}

interface ChaosServer {
  readonly baseUrl: string;
  readonly calls: Recorded[];
  readonly refreshes: () => number;
  stop(): Promise<void>;
}

interface ServerOptions {
  /** Responses returned in order; after the script ends every request succeeds. */
  script: readonly Response[];
  /** Bearer tokens the mock accepts; anything else answers 401. */
  validTokens?: readonly string[];
  /** Delay in milliseconds applied to the OAuth token endpoint. */
  refreshDelayMs?: number;
  /** Requests that never answer (used to exercise AbortController timeouts). */
  hangPaths?: readonly string[];
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty204(): Response {
  return new Response(null, { status: 204 });
}

function malformed(): Response {
  return new Response('{"filesystems": [', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function hang(): Promise<Response> {
  return new Promise<Response>(() => {
    // Intentionally never settles: the SDK must abort it.
  });
}

/** Stateful mock HTTP server whose behaviour changes per request. */
function startChaosServer(options: ServerOptions): ChaosServer {
  const calls: Recorded[] = [];
  let refreshCount = 0;
  let scriptIndex = 0;
  const started = Date.now();
  const hangPaths = new Set(options.hangPaths ?? []);
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      if (url.pathname === "/oauth/token") {
        refreshCount += 1;
        const issued = `fresh-token-${refreshCount}`;
        if (options.refreshDelayMs) {
          await new Promise((resolve) => setTimeout(resolve, options.refreshDelayMs));
        }
        return json({ access_token: issued, expires_in: 3600 });
      }
      calls.push({
        method: request.method,
        path: url.pathname,
        authorization: request.headers.get("authorization"),
        at: Date.now() - started,
      });
      if (hangPaths.has(url.pathname)) {
        return hang();
      }
      const valid = options.validTokens;
      if (valid && valid.length > 0) {
        const bearer = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
        if (!valid.includes(bearer)) {
          return json({ error: { code: "AuthenticationFailed" } }, 401);
        }
      }
      const next = options.script[scriptIndex];
      if (next !== undefined) {
        scriptIndex += 1;
        return next.clone();
      }
      return json({ filesystems: [] });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    refreshes: () => refreshCount,
    stop: () => server.stop(true),
  };
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (error: unknown) => error
  );
}

const servers: ChaosServer[] = [];

function launch(options: ServerOptions): ChaosServer {
  const server = startChaosServer(options);
  servers.push(server);
  return server;
}

afterAll(async () => {
  for (const server of servers) {
    await server.stop();
  }
});

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After waits before the retry", async () => {
    const server = launch({
      script: [json({ error: { code: "ServerBusy" } }, 429, { "Retry-After": "1" })],
    });
    const client = new DataLakeStorageClient({ baseUrl: server.baseUrl, maxRetries: 2 });
    const result = await client.filesystemList();
    expect(result.filesystems).toEqual([]);
    expect(server.calls).toHaveLength(2);
    const gap = (server.calls[1]?.at ?? 0) - (server.calls[0]?.at ?? 0);
    expect(gap).toBeGreaterThanOrEqual(900);
  });

  test("429 retries are capped by maxRetries and then surface", async () => {
    const busy = json({ error: { code: "ServerBusy" } }, 429, { "Retry-After": "0" });
    const server = launch({ script: [busy, busy, busy, busy] });
    const client = new DataLakeStorageClient({
      baseUrl: server.baseUrl,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const error = await rejection(client.filesystemList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(server.calls).toHaveLength(2);
  });

  test("502, 503 and 504 are each retried once", async () => {
    for (const status of [502, 503, 504]) {
      const server = launch({ script: [json({ error: { code: "Transient" } }, status)] });
      const client = new DataLakeStorageClient({
        baseUrl: server.baseUrl,
        maxRetries: 2,
        baseDelayMs: 1,
      });
      const result = await client.filesystemList();
      expect(result.filesystems).toEqual([]);
      expect(server.calls).toHaveLength(2);
    }
  });

  test("a run of 503 responses recovers on the third attempt", async () => {
    const server = launch({
      script: [json({}, 503), json({}, 503)],
    });
    const client = new DataLakeStorageClient({
      baseUrl: server.baseUrl,
      maxRetries: 3,
      baseDelayMs: 1,
    });
    const result = await client.filesystemList();
    expect(result.filesystems).toEqual([]);
    expect(server.calls).toHaveLength(3);
  });

  test("exhausted 504 retries keep the parsed error body", async () => {
    const outage = json({ error: { code: "GatewayTimeout" } }, 504);
    const server = launch({ script: [outage, outage, outage] });
    const client = new DataLakeStorageClient({
      baseUrl: server.baseUrl,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const error = await rejection(client.pathList({ filesystem: "demo", recursive: false }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toEqual({ error: { code: "GatewayTimeout" } });
    }
  });

  test("transient network failures are retried", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new Error("connection reset");
      }
      return json({ filesystems: [{ name: "demo" }] });
    };
    const client = new DataLakeStorageClient({ fetch: fetchImpl, maxRetries: 3, baseDelayMs: 1 });
    const result = await client.filesystemList();
    expect(result.filesystems?.[0]?.name).toBe("demo");
    expect(attempts).toBe(3);
  });

  test("a non-retryable 500 is surfaced with its status", async () => {
    const server = launch({ script: [json({ error: { code: "Internal" } }, 500)] });
    const client = new DataLakeStorageClient({ baseUrl: server.baseUrl, maxRetries: 3 });
    const error = await rejection(client.filesystemList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
    expect(server.calls).toHaveLength(1);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("a hanging response is aborted by the client timeout", async () => {
    const server = launch({ script: [], hangPaths: ["/"] });
    const client = new DataLakeStorageClient({
      baseUrl: server.baseUrl,
      timeoutMs: 25,
      maxRetries: 0,
    });
    const started = Date.now();
    const error = await rejection(client.filesystemList());
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("a hanging response is retried and then succeeds", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempts += 1;
      if (attempts === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        });
      }
      return Promise.resolve(json({ filesystems: [] }));
    };
    const client = new DataLakeStorageClient({
      fetch: fetchImpl,
      timeoutMs: 20,
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const result = await client.filesystemList();
    expect(result.filesystems).toEqual([]);
    expect(attempts).toBe(2);
  });

  test("the caller signal aborts a hanging request", async () => {
    const server = launch({ script: [], hangPaths: ["/demo"] });
    const controller = new AbortController();
    const client = new DataLakeStorageClient({
      baseUrl: server.baseUrl,
      timeoutMs: 5_000,
      maxRetries: 0,
    });
    const pending = client.pathList({
      filesystem: "demo",
      recursive: true,
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 10);
    const error = await rejection(pending);
    expect(error instanceof Error).toBe(true);
  });

  test("an already aborted signal fails fast", async () => {
    const server = launch({ script: [] });
    const controller = new AbortController();
    controller.abort();
    const client = new DataLakeStorageClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await rejection(client.filesystemList({ signal: controller.signal }));
    expect(error instanceof Error).toBe(true);
    expect(server.calls).toHaveLength(0);
  });
});

describe("chaos: payload shape", () => {
  test("malformed JSON on a 200 is reported as ApiError", async () => {
    const server = launch({ script: [malformed()] });
    const client = new DataLakeStorageClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await rejection(client.filesystemList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("an empty 204 body decodes to undefined", async () => {
    const server = launch({ script: [empty204()] });
    const client = new DataLakeStorageClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const result = await client.filesystemList();
    expect(result).toBeUndefined();
    expect(server.calls).toHaveLength(1);
  });

  test("an empty 204 is accepted by write operations", async () => {
    const server = launch({ script: [empty204(), empty204(), empty204()] });
    const client = new DataLakeStorageClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await client.filesystemCreate({ filesystem: "demo" });
    await client.filesystemDelete({ filesystem: "demo" });
    const lease = await client.pathLease({
      filesystem: "demo",
      path: "file.txt",
      leaseAction: "acquire",
    });
    expect(lease.status).toBe(204);
    expect(server.calls).toHaveLength(3);
  });

  test("truncated file reads still return the bytes received", async () => {
    const server = launch({
      script: [
        new Response("partial", {
          status: 206,
          headers: { "Content-Range": "bytes 0-6/100" },
        }),
      ],
    });
    const client = new DataLakeStorageClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const result = await client.pathRead({ filesystem: "demo", path: "file.txt" });
    expect(result.status).toBe(206);
    expect(new TextDecoder().decode(result.content)).toBe("partial");
    expect(result.headers["content-range"]).toBe("bytes 0-6/100");
  });

  test("non-JSON error bodies are kept verbatim", async () => {
    const server = launch({
      script: [new Response("upstream exploded", { status: 400 })],
    });
    const client = new DataLakeStorageClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await rejection(client.filesystemList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("an empty JSON object body is tolerated", async () => {
    const server = launch({ script: [new Response("{}", { status: 200 })] });
    const client = new DataLakeStorageClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const result = await client.pathList({ filesystem: "demo", recursive: false });
    expect(result).toEqual({});
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent 401s share a single refresh", async () => {
    const server = launch({
      script: [],
      validTokens: ["fresh-token-1"],
      refreshDelayMs: 5,
    });
    const client = new DataLakeStorageClient({
      baseUrl: server.baseUrl,
      accessToken: "stale-token",
      tokenProvider: async () => {
        const response = await fetch(`${server.baseUrl}/oauth/token`);
        const body = (await response.json()) as { access_token: string };
        return body.access_token;
      },
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const results = await Promise.all([
      client.filesystemList(),
      client.filesystemList(),
      client.filesystemList(),
      client.filesystemList(),
      client.filesystemList(),
    ]);
    expect(results).toHaveLength(5);
    expect(server.refreshes()).toBe(1);
    const authorized = server.calls.filter((call) => call.authorization === "Bearer fresh-token-1");
    expect(authorized.length).toBeGreaterThanOrEqual(5);
  });

  test("a failed refresh is retried by the next caller", async () => {
    const server = launch({ script: [], validTokens: ["fresh-token-2"] });
    let calls = 0;
    const client = new DataLakeStorageClient({
      baseUrl: server.baseUrl,
      accessToken: "stale-token",
      tokenProvider: async () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("identity provider unavailable");
        }
        return "fresh-token-2";
      },
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const first = await rejection(client.filesystemList());
    expect(first instanceof Error).toBe(true);
    const second = await client.filesystemList();
    expect(second.filesystems).toEqual([]);
    expect(calls).toBe(2);
  });

  test("a token is fetched lazily when none was supplied", async () => {
    const server = launch({ script: [], validTokens: ["fresh-token-1"] });
    let calls = 0;
    const client = new DataLakeStorageClient({
      baseUrl: server.baseUrl,
      tokenProvider: async () => {
        calls += 1;
        const response = await fetch(`${server.baseUrl}/oauth/token`);
        const body = (await response.json()) as { access_token: string };
        return body.access_token;
      },
    });
    await client.filesystemList();
    await client.filesystemList();
    expect(calls).toBe(1);
    expect(server.calls[1]?.authorization).toBe("Bearer fresh-token-1");
  });

  test("a 401 without a provider is surfaced, not retried", async () => {
    const server = launch({ script: [], validTokens: ["nobody-has-this"] });
    const client = new DataLakeStorageClient({
      baseUrl: server.baseUrl,
      accessToken: "wrong-token",
      maxRetries: 2,
    });
    const error = await rejection(client.filesystemList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(server.calls).toHaveLength(1);
    expect(server.refreshes()).toBe(0);
  });

  test("the refreshed token never appears in an error message", async () => {
    const secret = "fresh-token-1";
    const server = launch({
      script: [json({ error: { code: "AuthorizationPermissionMismatch" } }, 403)],
      validTokens: [secret],
    });
    const client = new DataLakeStorageClient({
      baseUrl: server.baseUrl,
      accessToken: "stale-token",
      tokenProvider: async () => {
        const response = await fetch(`${server.baseUrl}/oauth/token`);
        const body = (await response.json()) as { access_token: string };
        return body.access_token;
      },
      maxRetries: 2,
    });
    const error = await rejection(client.filesystemList());
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secret)).toBe(false);
      expect(error.message).toContain("403");
    }
  });
});

describe("chaos: MCP over the flaky transport", () => {
  test("path_list reports a 429 after retries through the MCP envelope", async () => {
    const busy = json({ error: { code: "ServerBusy" } }, 429, { "Retry-After": "0" });
    const server = launch({ script: [busy, busy, busy] });
    const mcp = createMcpServer(
      new DataLakeStorageClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 })
    );
    const result = await mcp.callTool("path_list", { filesystem: "demo", recursive: true });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    expect(server.calls).toHaveLength(3);
  });

  test("path_read retries a 503 and returns base64 content", async () => {
    const server = launch({
      script: [json({}, 503), new Response("hello", { status: 200 })],
    });
    const mcp = createMcpServer(
      new DataLakeStorageClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 })
    );
    const result = await mcp.callTool("path_read", {
      filesystem: "demo",
      path: "file.txt",
    });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as {
      status: number;
      contentBase64: string;
    };
    expect(parsed.status).toBe(200);
    expect(parsed.contentBase64).toBe(btoa("hello"));
  });

  test("path_delete tolerates an empty 204 response", async () => {
    const server = launch({ script: [empty204()] });
    const mcp = createMcpServer(new DataLakeStorageClient({ baseUrl: server.baseUrl }));
    const result = await mcp.callTool("path_delete", {
      filesystem: "demo",
      path: "file.txt",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("malformed JSON surfaces as an MCP error result", async () => {
    const server = launch({ script: [malformed()] });
    const mcp = createMcpServer(
      new DataLakeStorageClient({ baseUrl: server.baseUrl, maxRetries: 0 })
    );
    const result = await mcp.callTool("filesystem_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});
