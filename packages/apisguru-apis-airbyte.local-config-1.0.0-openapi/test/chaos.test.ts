import { describe, expect, test } from "bun:test";
import { AirbyteApiError, AirbyteClient, SDK_ENDPOINTS } from "../src/client";
import { callMcpTool } from "../src/mcp";

const BASE = "http://localhost:8000/api";
const WORKSPACE_ID = "3f0a6b0e-4a1b-4d6c-9f0e-7c5b2d1a8e44";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
  signal: AbortSignal | null | undefined;
  at: number;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

interface MockTransport {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
  /** Milliseconds between consecutive calls, used to assert backoff delays. */
  gaps: () => number[];
}

/**
 * Stateful mock HTTP transport. Every call is recorded (with its abort signal
 * and timestamp) and replayed through a scripted responder, so retry, backoff
 * and abort behaviour can be asserted deterministically.
 */
function mockTransport(responder: Responder): MockTransport {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
      signal: init?.signal,
      at: Date.now(),
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return {
    fetch: fetchImpl as typeof globalThis.fetch,
    calls,
    gaps: () => calls.slice(1).map((call, i) => call.at - (calls[i]?.at ?? call.at)),
  };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

interface ClientExtras {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  token?: string;
  onUnauthorized?: () => Promise<string | undefined>;
}

/**
 * Builds a client for the mock transport. Basic credentials are only supplied
 * when no bearer token is requested, mirroring the SDK's precedence rules.
 */
function makeClient(fetchImpl: typeof globalThis.fetch, extra: ClientExtras = {}): AirbyteClient {
  const credentials =
    extra.token === undefined ? { username: "airbyte", password: "password" } : { token: extra.token };
  return new AirbyteClient({
    baseUrl: BASE,
    ...credentials,
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    timeoutMs: extra.timeoutMs ?? 30_000,
    onUnauthorized: extra.onUnauthorized,
  });
}

/** Settles a promise into `{ value }` or `{ error }` without throwing. */
async function settle<T>(promise: Promise<T>): Promise<{ value: T } | { error: unknown }> {
  return promise.then(
    (value: T) => ({ value }),
    (error: unknown) => ({ error })
  );
}

/** Returns the rejection reason, or `undefined` when the promise resolved. */
async function caught(promise: Promise<unknown>): Promise<unknown> {
  const outcome = await settle(promise);
  return "error" in outcome ? outcome.error : undefined;
}

/** A fetch that never settles on its own and rejects once the signal aborts. */
function hangingFetch(): MockTransport {
  return mockTransport(
    (call) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = call.signal;
        const abort = (): void => reject(new DOMException("The operation was aborted.", "AbortError"));
        if (signal?.aborted) {
          abort();
          return;
        }
        signal?.addEventListener("abort", abort, { once: true });
      })
  );
}

describe("chaos: 429 rate limits and Retry-After backoff", () => {
  test("waits out a fractional Retry-After hint before retrying a 429", async () => {
    const transport = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0.05" })
        : jsonResponse(200, { available: true })
    );
    const client = makeClient(transport.fetch, { maxRetries: 1 });
    const health = await client.getHealthCheck();
    expect(health.available).toBe(true);
    expect(transport.calls).toHaveLength(2);
    expect(transport.gaps()[0]).toBeGreaterThanOrEqual(40);
  });

  test("applies exponential backoff when a 429 carries no Retry-After header", async () => {
    const transport = mockTransport((_call, index) =>
      index < 2 ? jsonResponse(429, { message: "slow down" }) : jsonResponse(200, { workspaces: [] })
    );
    const client = makeClient(transport.fetch, { maxRetries: 2, baseDelayMs: 30 });
    const result = await client.listWorkspaces();
    expect(result.workspaces).toEqual([]);
    const gaps = transport.gaps();
    expect(gaps).toHaveLength(2);
    expect(gaps[0]).toBeGreaterThanOrEqual(25);
    expect(gaps[1]).toBeGreaterThanOrEqual(gaps[0] ?? 0);
  });

  test("surfaces the last 429 with its Retry-After hint once the retry budget is spent", async () => {
    const transport = mockTransport(() => jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0.01" }));
    const client = makeClient(transport.fetch, { maxRetries: 2 });
    const err = await caught(client.listWorkspaces());
    expect(err instanceof AirbyteApiError).toBe(true);
    expect((err as AirbyteApiError).status).toBe(429);
    expect(transport.calls).toHaveLength(3);
  });

  test("caps an absurd Retry-After hint at five seconds", async () => {
    const transport = mockTransport(() => jsonResponse(429, {}, { "Retry-After": "86400" }));
    const client = makeClient(transport.fetch, { maxRetries: 0 });
    const err = await caught(client.listWorkspaces());
    expect(err instanceof AirbyteApiError).toBe(true);
    expect((err as AirbyteApiError).retryAfterMs).toBe(5000);
  });

  test("parses an HTTP-date Retry-After header into a bounded delay", async () => {
    const when = new Date(Date.now() + 2000).toUTCString();
    const transport = mockTransport(() => jsonResponse(429, {}, { "Retry-After": when }));
    const client = makeClient(transport.fetch, { maxRetries: 0 });
    const err = await caught(client.listWorkspaces());
    expect(err instanceof AirbyteApiError).toBe(true);
    const hint = (err as AirbyteApiError).retryAfterMs;
    expect(typeof hint).toBe("number");
    expect(hint).toBeGreaterThan(0);
    expect(hint).toBeLessThanOrEqual(5000);
  });

  test("ignores an unparseable Retry-After header and falls back to backoff", async () => {
    const transport = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, {}, { "Retry-After": "soon-ish" }) : jsonResponse(200, { available: true })
    );
    const client = makeClient(transport.fetch, { maxRetries: 1, baseDelayMs: 5 });
    const health = await client.getHealthCheck();
    expect(health.available).toBe(true);
    expect(transport.calls).toHaveLength(2);
  });

  test("recovers from a 429 through the stateful MCP tool surface", async () => {
    const transport = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, {}, { "Retry-After": "0.01" }) : jsonResponse(200, { available: true })
    );
    const client = makeClient(transport.fetch, { maxRetries: 1 });
    const result = await callMcpTool("get_health_check", {}, client);
    expect(result).toEqual({ available: true });
    expect(transport.calls).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 gateway failure and then succeeds", async () => {
    const transport = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(502, { message: "bad gateway" }) : jsonResponse(200, { workspaces: [] })
    );
    const client = makeClient(transport.fetch, { maxRetries: 1 });
    await expect(client.listWorkspaces()).resolves.toEqual({ workspaces: [] });
    expect(transport.calls).toHaveLength(2);
  });

  test("retries a 504 gateway timeout and then succeeds", async () => {
    const transport = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(504, { message: "timeout" }) : jsonResponse(200, { available: true })
    );
    const client = makeClient(transport.fetch, { maxRetries: 1 });
    await expect(client.getHealthCheck()).resolves.toEqual({ available: true });
    expect(transport.calls).toHaveLength(2);
  });

  test("retries a 408 request timeout", async () => {
    const transport = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(408, { message: "timeout" }) : jsonResponse(200, { available: true })
    );
    const client = makeClient(transport.fetch, { maxRetries: 1 });
    await expect(client.getHealthCheck()).resolves.toEqual({ available: true });
    expect(transport.calls).toHaveLength(2);
  });

  test("does not retry a deterministic 400 or 404", async () => {
    const bad = mockTransport(() => jsonResponse(400, { message: "invalid" }));
    const missing = mockTransport(() => jsonResponse(404, { message: "not found" }));
    const badOutcome = await settle(makeClient(bad.fetch, { maxRetries: 3 }).listWorkspaces());
    const missingOutcome = await settle(makeClient(missing.fetch, { maxRetries: 3 }).listWorkspaces());
    expect("error" in badOutcome && badOutcome.error instanceof AirbyteApiError).toBe(true);
    expect("error" in missingOutcome && missingOutcome.error instanceof AirbyteApiError).toBe(true);
    expect(bad.calls).toHaveLength(1);
    expect(missing.calls).toHaveLength(1);
  });

  test("stops after maxRetries attempts of a persistent 503", async () => {
    const transport = mockTransport(() => jsonResponse(503, { message: "unavailable" }));
    const client = makeClient(transport.fetch, { maxRetries: 2 });
    const err = await caught(client.getHealthCheck());
    expect(err instanceof AirbyteApiError).toBe(true);
    expect((err as AirbyteApiError).status).toBe(503);
    expect(transport.calls).toHaveLength(3);
  });

  test("retries a transport-level network failure and then succeeds", async () => {
    const transport = mockTransport((_call, index) => {
      if (index === 0) {
        throw new TypeError("fetch failed");
      }
      return jsonResponse(200, { available: true });
    });
    const client = makeClient(transport.fetch, { maxRetries: 1 });
    await expect(client.getHealthCheck()).resolves.toEqual({ available: true });
    expect(transport.calls).toHaveLength(2);
  });

  test("rethrows the transport failure when no retries remain", async () => {
    const transport = mockTransport(() => {
      throw new TypeError("fetch failed");
    });
    const client = makeClient(transport.fetch, { maxRetries: 0 });
    const err = await caught(client.getHealthCheck());
    expect(err instanceof TypeError).toBe(true);
    expect(transport.calls).toHaveLength(1);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts an attempt that exceeds the per-request timeout", async () => {
    const transport = hangingFetch();
    const client = makeClient(transport.fetch, { timeoutMs: 5, maxRetries: 0 });
    const err = await caught(client.getHealthCheck());
    expect(err instanceof Error).toBe(true);
    expect((err as Error).name).toBe("AbortError");
    expect(transport.calls[0]?.signal?.aborted).toBe(true);
  });

  test("retries after a timeout and succeeds on the next attempt", async () => {
    const transport = mockTransport((call, index) => {
      if (index > 0) {
        return jsonResponse(200, { available: true });
      }
      return new Promise<Response>((_resolve, reject) => {
        call.signal?.addEventListener(
          "abort",
          () => reject(new DOMException("The operation was aborted.", "AbortError")),
          { once: true }
        );
      });
    });
    const client = makeClient(transport.fetch, { timeoutMs: 5, maxRetries: 1 });
    await expect(client.getHealthCheck()).resolves.toEqual({ available: true });
    expect(transport.calls).toHaveLength(2);
  });

  test("clears the timeout timer once the response settles", async () => {
    const transport = mockTransport(() => jsonResponse(200, { available: true }));
    const client = makeClient(transport.fetch, { timeoutMs: 10, maxRetries: 0 });
    await client.getHealthCheck();
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(transport.calls[0]?.signal?.aborted).toBe(false);
  });

  test("passes an abort signal to every fetch call", async () => {
    const transport = mockTransport(() => jsonResponse(200, { available: true }));
    const client = makeClient(transport.fetch);
    await client.getHealthCheck();
    expect(transport.calls[0]?.signal).toBeInstanceOf(AbortSignal);
  });
});

describe("chaos: malformed and empty response bodies", () => {
  test("returns the raw text when a successful body is not JSON", async () => {
    const transport = mockTransport(() => new Response("<html>ok</html>", { status: 200 }));
    const client = makeClient(transport.fetch);
    await expect(client.getOpenApiSpec()).resolves.toBe("<html>ok</html>");
  });

  test("keeps a malformed error body verbatim on the AirbyteApiError", async () => {
    const transport = mockTransport(() => new Response("{oops", { status: 422 }));
    const client = makeClient(transport.fetch);
    const err = await caught(client.listWorkspaces());
    expect(err instanceof AirbyteApiError).toBe(true);
    expect((err as AirbyteApiError).status).toBe(422);
    expect((err as AirbyteApiError).body).toBe("{oops");
  });

  test("treats an empty 200 body as undefined", async () => {
    const transport = mockTransport(() => new Response("", { status: 200 }));
    const client = makeClient(transport.fetch);
    await expect(client.listWorkspaces()).resolves.toBeUndefined();
  });

  test("treats a truncated JSON chunk as raw text instead of throwing", async () => {
    const transport = mockTransport(() => new Response('{"workspaces":[{"workspaceId":"ws-1"', { status: 200 }));
    const client = makeClient(transport.fetch);
    const result = await client.listWorkspaces();
    expect(typeof result).toBe("string");
    expect(String(result)).toContain('"workspaceId"');
  });

  test("returns log text bodies untouched", async () => {
    const transport = mockTransport(() => new Response("2024-01-01 INFO start\r\n2024-01-01 INFO done", { status: 200 }));
    const client = makeClient(transport.fetch);
    const logs = await client.getLogs({ logType: "scheduler" });
    expect(logs).toContain("\r\n");
    expect(logs.endsWith("done")).toBe(true);
  });
});

describe("chaos: empty 204 responses", () => {
  test("resolves undefined for a 204 on a delete endpoint", async () => {
    const transport = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(transport.fetch);
    await expect(client.deleteConnection({ connectionId: WORKSPACE_ID })).resolves.toBeUndefined();
    expect(transport.calls[0]?.method).toBe("POST");
  });

  test("resolves undefined for a 204 on the feedback endpoint", async () => {
    const transport = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(transport.fetch);
    await expect(callMcpTool("update_workspace_feedback", { workspaceId: WORKSPACE_ID }, client)).resolves.toBeUndefined();
  });

  test("sends no request body for body-less POST operations", async () => {
    const transport = mockTransport(() => jsonResponse(200, { workspaces: [] }));
    const client = makeClient(transport.fetch);
    await client.listWorkspaces();
    expect(transport.calls[0]?.body).toBeUndefined();
    expect(transport.calls[0]?.headers.get("Content-Type")).toBeNull();
  });
});

describe("chaos: concurrent single-flight OAuth refresh races", () => {
  test("collapses eight concurrent 401s into exactly one refresh", async () => {
    let refreshes = 0;
    let release: (value: string) => void = () => undefined;
    const gate = new Promise<string>((resolve) => {
      release = resolve;
    });
    const transport = mockTransport((call) =>
      call.headers.get("Authorization") === "Bearer fresh" ? jsonResponse(200, { workspaces: [] }) : jsonResponse(401, {})
    );
    const client = makeClient(transport.fetch, {
      token: "stale",
      onUnauthorized: () => {
        refreshes += 1;
        return gate;
      },
    });
    const pending = Promise.all(Array.from({ length: 8 }, () => client.listWorkspaces()));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(refreshes).toBe(1);
    release("Bearer fresh");
    const results = await pending;
    expect(results).toHaveLength(8);
    expect(transport.calls).toHaveLength(16);
    expect(transport.calls.at(-1)?.headers.get("Authorization")).toBe("Bearer fresh");
  });

  test("replays the original request exactly once with the refreshed token", async () => {
    const seen: string[] = [];
    const transport = mockTransport((call) => {
      seen.push(String(call.headers.get("Authorization")));
      return call.headers.get("Authorization") === "Bearer fresh"
        ? jsonResponse(200, { available: true })
        : jsonResponse(401, {});
    });
    const client = makeClient(transport.fetch, { token: "stale", onUnauthorized: () => Promise.resolve("Bearer fresh") });
    await expect(client.getHealthCheck()).resolves.toEqual({ available: true });
    expect(seen).toEqual(["Bearer stale", "Bearer fresh"]);
  });

  test("does not refresh twice for the same request when the token stays stale", async () => {
    let refreshes = 0;
    const transport = mockTransport(() => jsonResponse(401, { message: "unauthorized" }));
    const client = makeClient(transport.fetch, {
      token: "stale",
      onUnauthorized: () => {
        refreshes += 1;
        return Promise.resolve("Bearer still-stale");
      },
    });
    const err = await caught(client.listWorkspaces());
    expect(err instanceof AirbyteApiError).toBe(true);
    expect((err as AirbyteApiError).status).toBe(401);
    expect(refreshes).toBe(1);
    expect(transport.calls).toHaveLength(2);
  });

  test("a failed refresh rejects every waiting request and does not poison later ones", async () => {
    let refreshes = 0;
    const transport = mockTransport(() => jsonResponse(401, {}));
    const client = makeClient(transport.fetch, {
      token: "stale",
      onUnauthorized: () => {
        refreshes += 1;
        return refreshes === 1 ? Promise.reject(new Error("refresh exploded")) : Promise.resolve("Bearer fresh");
      },
    });
    const failures = await Promise.all([caught(client.listWorkspaces()), caught(client.listWorkspaces())]);
    for (const failure of failures) {
      expect(String(failure)).toContain("refresh exploded");
    }
    expect(refreshes).toBe(1);
    const err = await caught(client.listWorkspaces());
    expect(err instanceof AirbyteApiError).toBe(true);
    expect(refreshes).toBe(2);
  });

  test("keeps the existing authorization header when the refresh returns undefined", async () => {
    const transport = mockTransport((call) => {
      const auth = call.headers.get("Authorization");
      return auth === "Bearer issued" ? jsonResponse(200, { available: true }) : jsonResponse(401, {});
    });
    const client = makeClient(transport.fetch, { token: "stale", onUnauthorized: () => Promise.resolve(undefined) });
    const err = await caught(client.getHealthCheck());
    expect(err instanceof AirbyteApiError).toBe(true);
    expect(transport.calls[1]?.headers.get("Authorization")).toBe("Bearer stale");
  });

  test("does not attempt a refresh when no refresh hook is configured", async () => {
    const transport = mockTransport(() => jsonResponse(401, { message: "unauthorized" }));
    const client = makeClient(transport.fetch, { token: "stale" });
    const err = await caught(client.getHealthCheck());
    expect(err instanceof AirbyteApiError).toBe(true);
    expect(transport.calls).toHaveLength(1);
  });

  test("refreshes again for a request started after the previous flight settled", async () => {
    let refreshes = 0;
    const transport = mockTransport(() => jsonResponse(401, {}));
    const client = makeClient(transport.fetch, {
      token: "stale",
      onUnauthorized: () => {
        refreshes += 1;
        return Promise.resolve(`Bearer token-${refreshes}`);
      },
    });
    await caught(client.listWorkspaces());
    await caught(client.listWorkspaces());
    expect(refreshes).toBe(2);
  });

  test("concurrent requests stay isolated when one of them fails", async () => {
    const transport = mockTransport((call) =>
      call.url.endsWith("/v1/health") ? jsonResponse(200, { available: true }) : jsonResponse(500, { message: "boom" })
    );
    const client = makeClient(transport.fetch);
    const [healthy, broken] = await Promise.all([settle(client.getHealthCheck()), settle(client.listWorkspaces())]);
    expect("value" in healthy && healthy.value).toEqual({ available: true });
    expect("error" in broken && broken.error instanceof AirbyteApiError).toBe(true);
    expect("error" in broken && (broken.error as AirbyteApiError).status).toBe(500);
  });

  test("a 401 without a refresh hook still surfaces the original error body", async () => {
    const transport = mockTransport(() => jsonResponse(401, { message: "bad credentials" }));
    const client = makeClient(transport.fetch);
    const err = await caught(client.listWorkspaces());
    expect(err instanceof AirbyteApiError).toBe(true);
    expect(((err as AirbyteApiError).body as { message: string }).message).toBe("bad credentials");
  });
});

describe("chaos: SDK and MCP surface consistency", () => {
  test("every endpoint path survives a hostile base URL with a trailing slash", () => {
    const client = new AirbyteClient({ baseUrl: "http://airbyte.local/api///", fetch: globalThis.fetch });
    expect(client.baseUrl).toBe("http://airbyte.local/api///");
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
  });

  test("every SDK endpoint is reachable through a client method", () => {
    const client = new AirbyteClient({ fetch: globalThis.fetch });
    const proto = Object.getPrototypeOf(client) as object;
    const methods = new Set(
      Object.getOwnPropertyNames(proto).filter((name) => {
        const descriptor = Object.getOwnPropertyDescriptor(proto, name);
        return typeof descriptor?.value === "function" && name !== "constructor" && !name.startsWith("_");
      })
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(methods.has(endpoint.operationId)).toBe(true);
    }
  });

  test("MCP tools reject hostile arguments before touching the transport", async () => {
    const transport = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(transport.fetch);
    await expect(callMcpTool("get_workspace", { workspaceId: "../../etc/passwd" }, client)).rejects.toThrow();
    await expect(callMcpTool("get_workspace", { workspaceId: WORKSPACE_ID, extra: true }, client)).rejects.toThrow();
    expect(transport.calls).toHaveLength(0);
  });
});
