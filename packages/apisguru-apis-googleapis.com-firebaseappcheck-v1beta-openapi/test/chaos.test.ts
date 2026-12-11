import { describe, expect, test } from "bun:test";
import {
  AbortError,
  ApiError,
  MAX_RETRY_DELAY_MS,
  OrchidClient,
  isAbortError,
  parseRetryAfter,
  type FetchLike,
  type TokenProvider,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const APP = "projects/123/apps/1:1234567890:ios:abcdef";
const PARENT = "projects/123";

interface Attempt {
  readonly url: URL;
  readonly method: string;
  readonly authorization: string | null;
}

/** Deterministic stateful mock HTTP transport with scripted responses. */
function statefulFetch(
  script: readonly ((attempt: number, url: URL) => Response | Promise<Response>)[]
): { fetch: FetchLike; attempts: Attempt[] } {
  const attempts: Attempt[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    attempts.push({
      url,
      method: init?.method ?? "GET",
      authorization: new Headers(init?.headers).get("Authorization"),
    });
    const index = Math.min(attempts.length - 1, script.length - 1);
    const step = script[index];
    if (!step) {
      throw new Error("empty response script");
    }
    return step(attempts.length, url);
  };
  return { fetch: fetchImpl, attempts };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function raw(text: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(text, { status, headers });
}

function noContent(): Response {
  return new Response(null, { status: 204 });
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("retries a 429 with a numeric Retry-After and then succeeds", async () => {
    const { fetch, attempts } = statefulFetch([
      () => json({ error: { code: 429 } }, 429, { "Retry-After": "0" }),
      () => json({ services: [] }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServices(PARENT)).resolves.toEqual({ services: [] });
    expect(attempts).toHaveLength(2);
  });

  test("retries an unbounded Retry-After without exceeding the delay cap", async () => {
    const started = Date.now();
    const { fetch, attempts } = statefulFetch([
      () => json({ error: { code: 429 } }, 429, { "Retry-After": "3600" }),
      () => json({ services: [{ name: "s" }] }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1 });
    const result = await client.listServices(PARENT);
    expect(result.services).toHaveLength(1);
    expect(attempts).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(MAX_RETRY_DELAY_MS + 1_500);
  });

  test("parses Retry-After delta-seconds, HTTP-dates and garbage", () => {
    expect(parseRetryAfter("2")).toBe(2_000);
    expect(parseRetryAfter("0.5")).toBe(500);
    expect(parseRetryAfter("999999")).toBe(MAX_RETRY_DELAY_MS);
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("soon-ish")).toBeNull();
    expect(parseRetryAfter(new Date(Date.now() - 60_000).toUTCString())).toBe(0);
    expect(parseRetryAfter(new Date(Date.now() + 60_000).toUTCString())).toBe(MAX_RETRY_DELAY_MS);
  });

  test("surfaces the 429 ApiError with its body once retries are exhausted", async () => {
    const { fetch, attempts } = statefulFetch([
      () => json({ error: { code: 429, status: "RESOURCE_EXHAUSTED" } }, 429, { "Retry-After": "0" }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServices(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: 429, status: "RESOURCE_EXHAUSTED" } });
    }
    expect(attempts).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("rides out a 502, then a 503, then a 504 before succeeding", async () => {
    const { fetch, attempts } = statefulFetch([
      () => json({ error: "bad gateway" }, 502),
      () => json({ error: "unavailable" }, 503),
      () => json({ error: "gateway timeout" }, 504),
      () => json({ debugTokens: [{ name: "token" }] }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.listDebugTokens(PARENT);
    expect(result.debugTokens?.[0]?.name).toBe("token");
    expect(attempts).toHaveLength(4);
  });

  test("retries a network-level failure and keeps the request idempotent", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("socket hang up");
      }
      return json({ alreadyConsumed: true });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.verifyAppCheckToken(PARENT, { appCheckToken: "jwt" })).resolves.toEqual({
      alreadyConsumed: true,
    });
    expect(calls).toBe(2);
  });

  test("never retries a non-retryable 500 and preserves the raw error body", async () => {
    const { fetch, attempts } = statefulFetch([() => raw("upstream exploded", 500)]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.listServices(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
    expect(attempts).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hung request via the per-attempt timeout", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("The operation was aborted")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listServices(PARENT)).rejects.toThrow(/aborted/i);
  });

  test("does not retry once the caller signal is aborted", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        calls += 1;
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.listServices(PARENT, {}, { signal: controller.signal }).catch(
      (err: unknown) => err
    );
    expect(isAbortError(error)).toBe(true);
    expect(error instanceof AbortError).toBe(true);
    expect(calls).toBe(1);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, attempts } = statefulFetch([() => json({ services: [] })]);
    const client = new OrchidClient({ fetch });
    await expect(client.listServices(PARENT, {}, { signal: controller.signal })).rejects.toThrow(
      "Request aborted by caller"
    );
    expect(attempts).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const { fetch } = statefulFetch([() => raw('{"services": [{"name": "trunc')]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listServices(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe('{"services": [{"name": "trunc');
    }
  });

  test("handles an empty 204 response as undefined", async () => {
    const { fetch } = statefulFetch([() => noContent()]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.deleteResourcePolicy(`${PARENT}/services/s/resourcePolicies/p`)
    ).resolves.toBeUndefined();
  });

  test("handles an empty 200 body without throwing", async () => {
    const { fetch } = statefulFetch([() => raw("", 200)]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getResourcePolicy(`${PARENT}/services/s/resourcePolicies/p`)).resolves.toBeUndefined();
  });

  test("keeps malformed error bodies as text on the ApiError", async () => {
    const { fetch } = statefulFetch([() => raw("<html>oops</html>", 400)]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listServices(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>oops</html>");
    }
  });

  test("recovers from a truncated stream then a good response", async () => {
    const truncated = new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"services": ['));
          controller.error(new Error("stream closed early"));
        },
      }),
      { status: 200 }
    );
    const { fetch, attempts } = statefulFetch([() => truncated, () => json({ services: [] })]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listServices(PARENT)).resolves.toEqual({ services: [] });
    expect(attempts).toHaveLength(2);
  });
});

describe("chaos: single-flight OAuth refresh races", () => {
  function countingProvider(): { provider: TokenProvider; count: () => number } {
    let refreshes = 0;
    return {
      provider: async () => {
        refreshes += 1;
        const issued = refreshes;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${issued}`;
      },
      count: () => refreshes,
    };
  }

  test("coalesces 20 concurrent requests into exactly one refresh", async () => {
    const { provider, count } = countingProvider();
    const { fetch, attempts } = statefulFetch([() => json({ services: [] })]);
    const client = new OrchidClient({ fetch, tokenProvider: provider });
    await Promise.all(Array.from({ length: 20 }, () => client.listServices(PARENT)));
    expect(count()).toBe(1);
    expect(attempts).toHaveLength(20);
    expect(new Set(attempts.map((attempt) => attempt.authorization))).toEqual(new Set(["Bearer token-1"]));
  });

  test("issues a fresh refresh after the in-flight one settles", async () => {
    const { provider, count } = countingProvider();
    const { fetch } = statefulFetch([() => json({ services: [] })]);
    const client = new OrchidClient({ fetch, tokenProvider: provider });
    await client.listServices(PARENT);
    await client.listServices(PARENT);
    expect(count()).toBe(2);
  });

  test("clears the in-flight token when the refresh rejects so the next call retries", async () => {
    let calls = 0;
    const provider: TokenProvider = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("refresh failed");
      }
      return "token-ok";
    };
    const { fetch, attempts } = statefulFetch([() => json({ services: [] })]);
    const client = new OrchidClient({ fetch, tokenProvider: provider });
    await expect(client.listServices(PARENT)).rejects.toThrow("refresh failed");
    await expect(client.listServices(PARENT)).resolves.toEqual({ services: [] });
    expect(calls).toBe(2);
    expect(attempts[0]?.authorization).toBe("Bearer token-ok");
  });

  test("retries a 401-style refresh cycle without leaking the stale token", async () => {
    let refreshes = 0;
    const provider: TokenProvider = async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const { fetch, attempts } = statefulFetch([
      () => json({ error: "unauthorized" }, 401),
      () => json({ services: [] }),
    ]);
    const client = new OrchidClient({ fetch, tokenProvider: provider, maxRetries: 0 });
    await expect(client.listServices(PARENT)).rejects.toThrow("HTTP 401");
    await expect(client.listServices(PARENT)).resolves.toEqual({ services: [] });
    expect(refreshes).toBe(2);
    expect(attempts.map((attempt) => attempt.authorization)).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("MCP tool handlers share the same single-flight refresh", async () => {
    const { provider, count } = countingProvider();
    const server = createMcpServer(
      new OrchidClient({ fetch: statefulFetch([() => json({ services: [] })]).fetch, tokenProvider: provider })
    );
    const results = await Promise.all([
      server.callTool("projects_services_list", { parent: PARENT }),
      server.callTool("projects_services_list", { parent: PARENT }),
      server.callTool("projects_apps_debug_tokens_list", { parent: PARENT }),
    ]);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(count()).toBe(1);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("reports retry exhaustion as an MCP error result with the status", async () => {
    const { fetch } = statefulFetch([() => json({ error: "unavailable" }, 503)]);
    const tools = createMcpTools(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const tool = tools.find((entry) => entry.name === "projects_apps_generate_app_attest_challenge");
    if (!tool) {
      throw new Error("generate challenge tool missing");
    }
    const result = await tool.handler({ app: APP });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("propagates a 204 delete through the MCP server as an empty text result", async () => {
    const { fetch } = statefulFetch([() => noContent()]);
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("projects_services_resource_policies_delete", {
      name: `${PARENT}/services/s/resourcePolicies/p`,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("");
  });

  test("every MCP tool rejects an empty input object before dispatch", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: statefulFetch([() => json({})]).fetch }));
    let checked = 0;
    for (const tool of server.listTools()) {
      const result = await server.callTool(tool.name, {});
      expect(result.isError).toBe(true);
      checked += 1;
    }
    expect(checked).toBe(30);
  });
});
