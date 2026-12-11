import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  TimeoutError,
  createClient,
  type FetchLike,
  type TokenProvider,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | undefined;
}

type Handler = (call: number, url: URL, init: RequestInit | undefined) => Response | Promise<Response>;

function recordingFetch(handler: Handler): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body ?? undefined,
    });
    return handler(calls.length, url, init);
  };
  return { fetch: impl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function hangingFetch(seen: AbortSignal[] = []): FetchLike {
  return (_input, init) =>
    new Promise<globalThis.Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal) {
        seen.push(signal);
        signal.addEventListener("abort", () => reject(new Error("fetch aborted")));
      }
    });
}

function deferredTokenProvider(delayMs = 5): TokenProvider & { calls: number } {
  const provider = {
    calls: 0,
    async getToken(): Promise<string> {
      provider.calls += 1;
      const issued = provider.calls;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return `token-${issued}`;
    },
  };
  return provider;
}

const BASE = "http://microcks.local/api";

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("429 honours a Retry-After delta-seconds header before retrying", async () => {
    const { fetch, calls } = recordingFetch((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json({ counter: 3 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1, maxRetryDelayMs: 120 });
    const started = Date.now();
    await expect(client.getServicesCounter()).resolves.toEqual({ counter: 3 });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(80);
  });

  test("429 honours an HTTP-date Retry-After header", async () => {
    const retryAt = new Date(Date.now() + 1_000).toUTCString();
    const { fetch, calls } = recordingFetch((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": retryAt }) : json({ counter: 1 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1, maxRetryDelayMs: 120 });
    const started = Date.now();
    await expect(client.getImportJobCounter()).resolves.toEqual({ counter: 1 });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(80);
  });

  test("429 with an unparseable Retry-After falls back to exponential backoff", async () => {
    const { fetch, calls } = recordingFetch((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "soon" }) : json({ counter: 2 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1, maxRetryDelayMs: 500 });
    const started = Date.now();
    await expect(client.getSecretsCounter()).resolves.toEqual({ counter: 2 });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(400);
  });

  test("exhausted 429 retries surface ApiError with the parsed body", async () => {
    const { fetch, calls } = recordingFetch(() => json({ message: "quota" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.getServices().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "quota" });
    }
    expect(calls).toHaveLength(3);
  });

  test("Retry-After delays are capped by maxRetryDelayMs", async () => {
    const { fetch, calls } = recordingFetch((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "3600" }) : json({ counter: 1 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1, maxRetryDelayMs: 40 });
    const started = Date.now();
    await expect(client.getServicesCounter()).resolves.toEqual({ counter: 1 });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("502 Bad Gateway is retried and then succeeds", async () => {
    const { fetch, calls } = recordingFetch((call) => (call === 1 ? json({ message: "bad gateway" }, 502) : json([])));
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getSecrets()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("double 503 Service Unavailable is retried twice before succeeding", async () => {
    const { fetch, calls } = recordingFetch((call) =>
      call <= 2 ? json({ message: "unavailable" }, 503) : json({ counter: 7 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getSecretsCounter()).resolves.toEqual({ counter: 7 });
    expect(calls).toHaveLength(3);
  });

  test("exhausted 504 Gateway Timeout surfaces ApiError", async () => {
    const { fetch, calls } = recordingFetch(() => json({ message: "timeout" }, 504));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.getKeycloakConfig().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(2);
  });

  test("500 Internal Server Error is not retried", async () => {
    const { fetch, calls } = recordingFetch(() => json({ message: "boom" }, 500));
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getFeaturesConfiguration()).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("a non-retryable 404 stops the retry loop after a transient 503", async () => {
    const { fetch, calls } = recordingFetch((call) =>
      call === 1 ? json({ message: "unavailable" }, 503) : json({ message: "not found" }, 404)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.getSecret("missing").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(calls).toHaveLength(2);
  });

  test("network failures are retried and then succeed", async () => {
    const { fetch, calls } = recordingFetch((call) => {
      if (call === 1) {
        throw new Error("ECONNRESET");
      }
      return json({ counter: 5 });
    });
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getServicesCounter()).resolves.toEqual({ counter: 5 });
    expect(calls).toHaveLength(2);
  });

  test("exhausted network failures rethrow the last transport error", async () => {
    const { fetch, calls } = recordingFetch(() => {
      throw new Error("ENOTFOUND");
    });
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getServicesLabels()).rejects.toThrow("ENOTFOUND");
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: AbortController timeouts and caller aborts", () => {
  test("a hanging request times out with TimeoutError after every retry", async () => {
    const signals: AbortSignal[] = [];
    const client = new OrchidClient({ fetch: hangingFetch(signals), timeoutMs: 5, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.getServices().catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timeoutMs).toBe(5);
    }
    expect(signals).toHaveLength(2);
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  });

  test("a timeout on the first attempt is retried and then succeeds", async () => {
    const { fetch, calls } = recordingFetch((call, _url, init) => {
      if (call === 1) {
        return new Promise<globalThis.Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("fetch aborted")));
        });
      }
      return json({ counter: 9 });
    });
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getImportJobCounter()).resolves.toEqual({ counter: 9 });
    expect(calls).toHaveLength(2);
  });

  test("a caller abort is not retried", async () => {
    const controller = new AbortController();
    const { fetch, calls } = recordingFetch((_call, _url, init) => {
      return new Promise<globalThis.Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("caller aborted")));
        controller.abort();
      });
    });
    const client = new OrchidClient({ fetch, timeoutMs: 1_000, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getService("svc-1", false, { signal: controller.signal })).rejects.toThrow(
      "Request aborted"
    );
    expect(calls).toHaveLength(1);
  });

  test("an already aborted signal rejects without touching the network", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = recordingFetch(() => json([]));
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    await expect(client.getSecret("s-1", { signal: controller.signal })).rejects.toThrow("Request aborted");
    expect(calls).toHaveLength(0);
  });

  test("a timeout racing a caller abort reports the caller abort", async () => {
    const controller = new AbortController();
    const { fetch } = recordingFetch((_call, _url, init) => {
      return new Promise<globalThis.Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    });
    const client = new OrchidClient({ fetch, timeoutMs: 50, maxRetries: 0 });
    await expect(client.getServicesCounter({ signal: controller.signal })).rejects.toThrow("Request aborted");
  });
});

describe("chaos: malformed payloads and empty responses", () => {
  test("malformed JSON on a 200 response is not retried", async () => {
    const { fetch, calls } = recordingFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.getServicesLabels().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
    expect(calls).toHaveLength(1);
  });

  test("malformed JSON on an error response is preserved as the ApiError body", async () => {
    const { fetch } = recordingFetch(
      () => new Response("{broken", { status: 400, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.createSecret({ name: "s", description: "d" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("{broken");
    }
  });

  test("a truncated JSON body is rejected as malformed", async () => {
    const { fetch } = recordingFetch(
      () => new Response('{"counter": 1', { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getServicesCounter()).rejects.toThrow("Malformed JSON response");
  });

  test("a 204 No Content resolves to undefined", async () => {
    const { fetch } = recordingFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteSecret("secret-1")).resolves.toBeUndefined();
  });

  test("an empty 200 body with a JSON content type resolves to undefined", async () => {
    const { fetch } = recordingFetch(
      () => new Response("", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.getResource("empty")).resolves.toBeUndefined();
  });

  test("a plain-text response is returned verbatim", async () => {
    const { fetch } = recordingFetch(
      () => new Response("exported-snapshot", { status: 200, headers: { "Content-Type": "text/plain" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.exportSnapshot(["svc-1"])).resolves.toBe("exported-snapshot");
  });

  test("a binary artifact upload survives a flaky first attempt", async () => {
    const { fetch, calls } = recordingFetch((call) =>
      call === 1 ? json({ message: "unavailable" }, 503) : new Response("Imported", { status: 201 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const file = new Blob(["openapi: 3.0.2"], { type: "application/yaml" });
    await expect(client.uploadArtifact(file, true, "api.yaml")).resolves.toBe("Imported");
    expect(calls).toHaveLength(2);
    expect(calls[1]?.body instanceof FormData).toBe(true);
    expect(calls[1]?.headers.get("Content-Type")).toBeNull();
  });
});

describe("chaos: single-flight OAuth token refresh races", () => {
  test("concurrent requests share one in-flight token refresh", async () => {
    const auth = deferredTokenProvider();
    const { fetch, calls } = recordingFetch(() => json({ counter: 1 }));
    const client = new OrchidClient({ fetch, auth, maxRetries: 0 });
    await Promise.all([
      client.getServicesCounter(),
      client.getSecretsCounter(),
      client.getImportJobCounter(),
      client.getServicesCounter(),
      client.getSecretsCounter(),
    ]);
    expect(auth.calls).toBe(1);
    expect(client.tokenRefreshCount).toBe(1);
    expect(calls).toHaveLength(5);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("a failed refresh is not cached and the next call refreshes again", async () => {
    let attempts = 0;
    const auth: TokenProvider = {
      async getToken(): Promise<string> {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh denied");
        }
        return "token-2";
      },
    };
    const { fetch } = recordingFetch(() => json({ counter: 1 }));
    const client = new OrchidClient({ fetch, auth, maxRetries: 0 });
    await expect(client.getServicesCounter()).rejects.toThrow("refresh denied");
    await expect(client.getServicesCounter()).resolves.toEqual({ counter: 1 });
    expect(attempts).toBe(2);
    expect(client.tokenRefreshCount).toBe(2);
  });

  test("sequential requests refresh the token once per request", async () => {
    const auth = deferredTokenProvider(1);
    const { fetch } = recordingFetch(() => json([]));
    const client = new OrchidClient({ fetch, auth, maxRetries: 0 });
    await client.getSecrets();
    await client.getSecrets();
    expect(auth.calls).toBe(2);
  });

  test("a retried request resolves a fresh token after the previous refresh settled", async () => {
    const auth = deferredTokenProvider(1);
    const { fetch, calls } = recordingFetch((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ counter: 2 })
    );
    const client = new OrchidClient({ fetch, auth, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getServicesCounter()).resolves.toEqual({ counter: 2 });
    expect(calls).toHaveLength(2);
    expect(auth.calls).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("custom token header name and prefix are applied", async () => {
    const auth: TokenProvider = { getToken: async () => "key-123", headerName: "X-Api-Key", prefix: "" };
    const { fetch, calls } = recordingFetch(() => json([]));
    const client = new OrchidClient({ fetch, auth });
    await client.getServices();
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("key-123");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("a token containing CRLF is rejected before the request is sent", async () => {
    const auth: TokenProvider = { getToken: async () => "abc\r\nInjected: 1" };
    const { fetch, calls } = recordingFetch(() => json([]));
    const client = new OrchidClient({ fetch, auth, maxRetries: 0 });
    await expect(client.getServices()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("a refresh racing with a failing request still resolves exactly once", async () => {
    const auth = deferredTokenProvider(2);
    const { fetch, calls } = recordingFetch((call) =>
      call === 1 ? json({ message: "boom" }, 500) : json({ counter: 4 })
    );
    const client = new OrchidClient({ fetch, auth, maxRetries: 0 });
    const outcomes = await Promise.allSettled([client.getServicesCounter(), client.getSecretsCounter()]);
    expect(outcomes[0]?.status).toBe("rejected");
    expect(outcomes[1]?.status).toBe("fulfilled");
    expect(auth.calls).toBe(1);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: MCP tool dispatch under failure", () => {
  test("MCP handlers report exhausted retries as prefixed tool errors", async () => {
    const { fetch } = recordingFetch(() => json({ message: "down" }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_secret", { id: "s-1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP handlers surface timeouts as tool errors", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 }));
    const entry = tools.find((candidate) => candidate.name === "get_services_counter");
    if (!entry) {
      throw new Error("get_services_counter tool missing");
    }
    const result = await entry.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Request timed out after 5ms");
  });

  test("MCP handlers reject malformed JSON payloads", async () => {
    const { fetch } = recordingFetch(
      () => new Response("{oops", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_services_labels", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Malformed JSON response");
  });

  test("MCP handlers map a 204 into the OK sentinel", async () => {
    const { fetch } = recordingFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_service", { id: "svc-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("concurrent MCP calls share one OAuth refresh", async () => {
    const auth = deferredTokenProvider();
    const { fetch } = recordingFetch(() => json({ counter: 1 }));
    const server = createMcpServer(new OrchidClient({ fetch, auth, maxRetries: 0 }));
    await Promise.all([
      server.callTool("get_services_counter", {}),
      server.callTool("get_secrets_counter", {}),
      server.callTool("get_import_job_counter", {}),
    ]);
    expect(auth.calls).toBe(1);
  });

  test("MCP strict schemas reject prototype-pollution style input", async () => {
    const { fetch } = recordingFetch(() => json({ id: "s" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const polluted = JSON.parse('{"id":"s-1","__proto__":{"admin":true}}') as Record<string, unknown>;
    const result = await server.callTool("get_secret", polluted);
    expect(result.isError).toBe(true);
  });

  test("path traversal attempts stay encoded inside the path segment", async () => {
    const { fetch, calls } = recordingFetch(() => json({ id: "x" }));
    const client = createClient({ fetch });
    await client.getResource("../../secrets/admin");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(new URL(BASE).origin);
    expect(url.pathname).toBe("/api/resources/..%2F..%2Fsecrets%2Fadmin");
  });
});
