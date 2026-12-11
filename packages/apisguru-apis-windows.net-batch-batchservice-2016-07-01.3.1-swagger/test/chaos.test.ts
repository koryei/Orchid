import { describe, expect, test } from "bun:test";
import { ApiError, BatchClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { TokenSource } from "../src/oauth";
import { jsonStep, sleep, startChaosServer, withServer } from "./chaos-server";

/** Client bound to a local mock server with fast retry timing. */
function clientFor(url: string, extra: { maxRetries?: number; timeoutMs?: number } = {}): BatchClient {
  return new BatchClient({
    baseUrl: url,
    accessToken: "chaos-token",
    maxRetries: extra.maxRetries ?? 2,
    baseDelayMs: 1,
    timeoutMs: extra.timeoutMs ?? 5_000,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("a 429 with Retry-After is retried and then succeeds", async () => {
    await withServer(
      [jsonStep({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }), jsonStep({ id: "job-1" })],
      async (server) => {
        const client = clientFor(server.url);
        await expect(client.jobGet("job-1")).resolves.toEqual({ id: "job-1" });
        expect(server.hits()).toBe(2);
      }
    );
  });

  test("a Retry-After delay is honoured instead of the default backoff", async () => {
    await withServer(
      [jsonStep({ code: "TooManyRequests" }, 429, { "Retry-After": "1" }), jsonStep({ id: "job-1" })],
      async (server) => {
        const client = clientFor(server.url);
        const started = Date.now();
        await client.jobGet("job-1");
        expect(Date.now() - started).toBeGreaterThanOrEqual(900);
        expect(server.hits()).toBe(2);
      }
    );
  });

  test("exhausted 429 retries surface an ApiError with the service code", async () => {
    await withServer(
      [jsonStep({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })],
      async (server) => {
        const client = clientFor(server.url, { maxRetries: 2 });
        const error = await client.jobGet("job-1").catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(429);
          expect(error.code).toBe("TooManyRequests");
        }
        expect(server.hits()).toBe(3);
      }
    );
  });

  test("an invalid Retry-After falls back to linear backoff", async () => {
    await withServer(
      [jsonStep({ code: "TooManyRequests" }, 429, { "Retry-After": "soon" }), jsonStep({ ok: true })],
      async (server) => {
        const client = clientFor(server.url, { maxRetries: 1 });
        await expect(client.jobGet("job-1")).resolves.toEqual({ ok: true });
        expect(server.hits()).toBe(2);
      }
    );
  });
});

describe("chaos: transient 5xx outages", () => {
  test("502, 503 and 504 are retried until the service recovers", async () => {
    await withServer(
      [
        jsonStep({ message: "bad gateway" }, 502),
        jsonStep({ message: "busy" }, 503),
        jsonStep({ message: "gateway timeout" }, 504),
        jsonStep({ id: "pool-1" }),
      ],
      async (server) => {
        const client = clientFor(server.url, { maxRetries: 3 });
        await expect(client.poolGet("pool-1")).resolves.toEqual({ id: "pool-1" });
        expect(server.hits()).toBe(4);
      }
    );
  });

  test("a 500 is not retried because it is not transient", async () => {
    await withServer([jsonStep({ code: "InternalError" }, 500)], async (server) => {
      const client = clientFor(server.url, { maxRetries: 3 });
      const error = await client.poolGet("pool-1").catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      expect(server.hits()).toBe(1);
    });
  });

  test("a persistent 503 gives up after the retry budget", async () => {
    await withServer([jsonStep({ code: "ServerBusy" }, 503)], async (server) => {
      const client = clientFor(server.url, { maxRetries: 2 });
      const error = await client.poolGet("pool-1").catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      expect(server.hits()).toBe(3);
    });
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    await withServer([{ delayMs: 300, ...jsonStep({ id: "late" }) }], async (server) => {
      const client = clientFor(server.url, { timeoutMs: 40, maxRetries: 0 });
      const error = await client.jobGet("job-1").catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      if (error instanceof Error) {
        expect(error.name).toBe("AbortError");
      }
    });
  });

  test("a slow first attempt is retried and then succeeds", async () => {
    await withServer([{ delayMs: 120, ...jsonStep({ id: "slow" }) }, jsonStep({ id: "fast" })], async (server) => {
      const client = clientFor(server.url, { timeoutMs: 60, maxRetries: 1 });
      await expect(client.jobGet("job-1")).resolves.toEqual({ id: "fast" });
      expect(server.hits()).toBe(2);
    });
  });

  test("a caller signal aborts an in-flight request", async () => {
    await withServer([{ delayMs: 300, ...jsonStep({ id: "never" }) }], async (server) => {
      const client = clientFor(server.url, { maxRetries: 0 });
      const controller = new AbortController();
      const pending = client.invoke("Job_Get", { pathParams: { jobId: "job-1" }, signal: controller.signal });
      setTimeout(() => controller.abort(), 20);
      const error = await pending.catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
    });
  });
});

describe("chaos: malformed payloads", () => {
  test("a truncated JSON body on a 200 is rejected", async () => {
    await withServer(
      [{ status: 200, headers: { "Content-Type": "application/json" }, body: '{"id":"job-1"' }],
      async (server) => {
        const client = clientFor(server.url, { maxRetries: 0 });
        await expect(client.jobGet("job-1")).rejects.toThrow("Malformed JSON response");
      }
    );
  });

  test("a non-JSON content type is returned as raw text", async () => {
    await withServer(
      [{ status: 200, headers: { "Content-Type": "text/plain" }, body: "plain text" }],
      async (server) => {
        const client = clientFor(server.url);
        await expect(client.jobGet("job-1")).resolves.toBe("plain text");
      }
    );
  });

  test("a malformed error body still produces a usable ApiError", async () => {
    await withServer(
      [{ status: 400, headers: { "Content-Type": "application/json" }, body: "{broken" }],
      async (server) => {
        const client = clientFor(server.url, { maxRetries: 0 });
        const error = await client.jobGet("job-1").catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(400);
          expect(error.code).toBeUndefined();
          expect(error.message).toBe("HTTP 400");
        }
      }
    );
  });
});

describe("chaos: empty bodies", () => {
  test("a 204 No Content resolves to undefined", async () => {
    await withServer([{ status: 204 }], async (server) => {
      const client = clientFor(server.url);
      await expect(client.jobDelete("job-1")).resolves.toBeUndefined();
    });
  });

  test("an empty 200 body resolves to undefined", async () => {
    await withServer([{ status: 200, headers: { "Content-Type": "application/json" } }], async (server) => {
      const client = clientFor(server.url);
      await expect(client.poolDelete("pool-1")).resolves.toBeUndefined();
    });
  });

  test("a HEAD request never reads a body", async () => {
    await withServer([{ status: 200, body: '{"etag":"abc"}' }], async (server) => {
      const client = clientFor(server.url);
      await expect(client.poolExists("pool-1")).resolves.toBeUndefined();
      expect(server.requests[0]?.method).toBe("HEAD");
    });
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent resolves share one in-flight refresh", async () => {
    let calls = 0;
    const source = new TokenSource({
      refresh: async () => {
        calls += 1;
        await sleep(10);
        return `token-${calls}`;
      },
    });
    const results = await Promise.all([source.resolve(), source.resolve(), source.resolve()]);
    expect(calls).toBe(1);
    expect(new Set(results)).toEqual(new Set(["token-1"]));
    expect(source.refreshes).toBe(1);
  });

  test("a failed refresh rejects every waiter and can be retried", async () => {
    let calls = 0;
    const source = new TokenSource({
      refresh: async () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("identity endpoint unavailable");
        }
        return "token-ok";
      },
    });
    const settled = await Promise.allSettled([source.resolve(), source.resolve()]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    await expect(source.resolve()).resolves.toBe("token-ok");
    expect(source.refreshes).toBe(2);
  });

  test("a stale 401 cannot discard a freshly rotated token", async () => {
    const source = new TokenSource({ initial: "token-a", refresh: () => "token-b" });
    source.invalidate("token-a");
    await expect(source.resolve()).resolves.toBe("token-b");
    source.invalidate("token-a");
    expect(source.get()).toBe("token-b");
    source.invalidate("token-b");
    expect(source.get()).toBeUndefined();
  });

  test("the credential source never serializes its secret", () => {
    const source = new TokenSource({ initial: "secret-token" });
    expect(source.get()).toBe("secret-token");
    expect(String(source)).toBe("[REDACTED]");
    expect(`${source}`).toBe("[REDACTED]");
    expect(JSON.stringify({ source })).toBe('{"source":"[REDACTED]"}');
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("an MCP handler reports a 503 outage as a tool error", async () => {
    await withServer([jsonStep({ code: "ServerBusy", message: "busy" }, 503)], async (server) => {
      const client = clientFor(server.url, { maxRetries: 1 });
      const toolServer = createMcpServer(client);
      const result = await toolServer.callTool("pool_list", {});
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("503");
    });
  });

  test("an MCP handler survives a 429 retry storm", async () => {
    await withServer(
      [
        jsonStep({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }),
        jsonStep({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }),
        jsonStep({ value: [{ id: "pool-1" }] }),
      ],
      async (server) => {
        const client = clientFor(server.url, { maxRetries: 3 });
        const toolServer = createMcpServer(client);
        const result = await toolServer.callTool("pool_list", { maxResults: 1 });
        expect(result.isError).toBeUndefined();
        expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ id: "pool-1" }] }));
        expect(server.hits()).toBe(3);
      }
    );
  });
});

describe("chaos: stateful sequencing", () => {
  test("a request sequence sees monotonically changing server state", async () => {
    const server = startChaosServer([jsonStep({ value: 1 }), jsonStep({ value: 2 }), jsonStep({ value: 3 })]);
    try {
      const client = clientFor(server.url);
      expect(await client.jobGet("a")).toEqual({ value: 1 });
      expect(await client.jobGet("b")).toEqual({ value: 2 });
      expect(await client.jobGet("c")).toEqual({ value: 3 });
      expect(server.requests.map((entry) => entry.path)).toEqual(["/jobs/a", "/jobs/b", "/jobs/c"]);
      expect(server.requests.every((entry) => entry.authorization === "Bearer chaos-token")).toBe(true);
    } finally {
      server.stop();
    }
  });
});
