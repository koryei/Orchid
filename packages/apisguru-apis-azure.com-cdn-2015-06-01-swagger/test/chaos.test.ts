import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type FetchLike,
  type Profile,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

/* ------------------------------------------------------------------ */
/* Stateful scripted HTTP mock                                         */
/* ------------------------------------------------------------------ */

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (
  url: URL,
  init: RequestInit | undefined,
  call: number
) => Response | Promise<Response>;

/**
 * Stateful mock HTTP endpoint: a queue of scripted responders is consumed in
 * order and the fallback responder handles every remaining call. All requests
 * are recorded so tests can assert on retry counts, headers and bodies.
 */
class StatefulHttpMock {
  readonly calls: Recorded[] = [];
  private readonly queue: Responder[] = [];
  private readonly fallback: Responder;

  constructor(fallback: Responder = () => json({ value: [] })) {
    this.fallback = fallback;
  }

  enqueue(...responders: Responder[]): this {
    this.queue.push(...responders);
    return this;
  }

  readonly fetch: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    this.calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = this.queue.shift();
    const call = this.calls.length;
    return next === undefined ? this.fallback(url, init, call) : next(url, init, call);
  };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status: number): Response {
  return new Response(null, { status });
}

function outage(status: number): Response {
  return json({ code: `Outage${status}`, message: "transient" }, status);
}

function recorded(server: StatefulHttpMock, index: number): Recorded {
  const call = server.calls[index];
  if (call === undefined) {
    throw new Error(`expected a recorded call at index ${index}`);
  }
  return call;
}

const PROFILE: Profile = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/cdn",
  name: "cdn",
  type: "Microsoft.Cdn/profiles",
  location: "westus",
  properties: { provisioningState: "Succeeded", resourceState: "Active" },
};

const BASE = { subscriptionId: "sub", resourceGroupName: "rg", profileName: "cdn" };

/* ------------------------------------------------------------------ */
/* 429 rate limits and Retry-After backoff                            */
/* ------------------------------------------------------------------ */

describe("chaos: 429 rate limits and Retry-After backoff", () => {
  test("honours a numeric Retry-After before retrying", async () => {
    const server = new StatefulHttpMock()
      .enqueue(
        () => json({ message: "slow down" }, 429, { "Retry-After": "0.05" }),
        () => json(PROFILE)
      );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = performance.now();
    const result = await client.profilesGet(BASE);
    const elapsed = performance.now() - started;
    expect(result).toEqual(PROFILE);
    expect(server.calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("falls back to exponential backoff when Retry-After is absent", async () => {
    const server = new StatefulHttpMock()
      .enqueue(
        () => json({ message: "slow down" }, 429),
        () => json({ message: "slow down" }, 429),
        () => json(PROFILE)
      );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 5, maxRetries: 2 });
    await expect(client.profilesGet(BASE)).resolves.toEqual(PROFILE);
    expect(server.calls).toHaveLength(3);
    expect(new Set(server.calls.map((call) => call.url)).size).toBe(1);
  });

  test("ignores a stale HTTP-date Retry-After and retries immediately", async () => {
    const stale = new Date(Date.now() - 60_000).toUTCString();
    const server = new StatefulHttpMock()
      .enqueue(
        () => json({ message: "slow down" }, 429, { "Retry-After": stale }),
        () => json(PROFILE)
      );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = performance.now();
    await expect(client.profilesGet(BASE)).resolves.toEqual(PROFILE);
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(server.calls).toHaveLength(2);
  });

  test("ignores an unparseable Retry-After header", async () => {
    const server = new StatefulHttpMock()
      .enqueue(
        () => json({ message: "slow down" }, 429, { "Retry-After": "soon-ish" }),
        () => json(PROFILE)
      );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.profilesGet(BASE)).resolves.toEqual(PROFILE);
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces 429 as ApiError once retries are exhausted", async () => {
    const server = new StatefulHttpMock(() =>
      json({ code: "TooManyRequests", message: "quota" }, 429, { "Retry-After": "0" })
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "quota" });
    }
    expect(server.calls).toHaveLength(3);
  });

  test("concurrent 429 storms retry independently per request", async () => {
    const attempts = new Map<string, number>();
    const server = new StatefulHttpMock((url) => {
      const seen = (attempts.get(url.pathname) ?? 0) + 1;
      attempts.set(url.pathname, seen);
      return seen === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(PROFILE);
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    const results = await Promise.all([
      client.profilesGet({ ...BASE, profileName: "one" }),
      client.profilesGet({ ...BASE, profileName: "two" }),
      client.profilesGet({ ...BASE, profileName: "three" }),
    ]);
    expect(results).toHaveLength(3);
    expect(server.calls).toHaveLength(6);
    for (const result of results) {
      expect(result.name).toBe("cdn");
    }
  });

  test("redacts the bearer token echoed in a 429 body", async () => {
    const secret = "chaos-secret-token";
    const server = new StatefulHttpMock(() =>
      json({ code: "TooManyRequests", message: `rate limited for ${secret}` }, 429, {
        "Retry-After": "0",
      })
    );
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: secret,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      const serialized = JSON.stringify(error.body);
      expect(serialized).not.toContain(secret);
      expect(serialized).toContain("[REDACTED]");
    }
  });
});

/* ------------------------------------------------------------------ */
/* 502 / 503 / 504 transient outages                                  */
/* ------------------------------------------------------------------ */

describe("chaos: transient 502/503/504 outages", () => {
  test("retries 502 and then succeeds", async () => {
    const server = new StatefulHttpMock()
      .enqueue(() => outage(502), () => json(PROFILE));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.profilesGet(BASE)).resolves.toEqual(PROFILE);
    expect(server.calls).toHaveLength(2);
  });

  test("retries 503 and then succeeds", async () => {
    const server = new StatefulHttpMock()
      .enqueue(() => outage(503), () => json(PROFILE));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.profilesGet(BASE)).resolves.toEqual(PROFILE);
    expect(server.calls).toHaveLength(2);
  });

  test("retries 504 and then succeeds", async () => {
    const server = new StatefulHttpMock()
      .enqueue(() => outage(504), () => json(PROFILE));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.profilesGet(BASE)).resolves.toEqual(PROFILE);
    expect(server.calls).toHaveLength(2);
  });

  test("rides out a 502/503/504 outage streak", async () => {
    const server = new StatefulHttpMock()
      .enqueue(() => outage(502), () => outage(503), () => outage(504), () => json(PROFILE));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.profilesGet(BASE)).resolves.toEqual(PROFILE);
    expect(server.calls).toHaveLength(4);
  });

  test("does not retry a non-retryable 404", async () => {
    const server = new StatefulHttpMock(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 3 });
    const error = await client.profilesGet(BASE).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(server.calls).toHaveLength(1);
  });

  test("retries a dropped connection and then succeeds", async () => {
    const server = new StatefulHttpMock()
      .enqueue(
        () => {
          throw new Error("ECONNRESET");
        },
        () => json(PROFILE)
      );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.profilesGet(BASE)).resolves.toEqual(PROFILE);
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces a truncated response stream after retries", async () => {
    const truncated = (): Response =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"value":['));
            controller.error(new Error("stream truncated"));
          },
        }),
        { status: 200 }
      );
    const server = new StatefulHttpMock(() => truncated());
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).rejects.toThrow("stream truncated");
    expect(server.calls).toHaveLength(2);
  });
});

/* ------------------------------------------------------------------ */
/* AbortController timeouts and caller cancellation                   */
/* ------------------------------------------------------------------ */

describe("chaos: AbortController timeouts and cancellation", () => {
  function hangingFetch(): FetchLike {
    return (_input, init) => {
      const signal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        if (signal === undefined || signal === null) {
          reject(new Error("missing abort signal"));
          return;
        }
        if (signal.aborted) {
          reject(signal.reason);
          return;
        }
        signal.addEventListener("abort", () => reject(signal.reason));
      });
    };
  }

  test("aborts a hanging request at the configured timeout", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Request timed out after 10ms");
  });

  test("a timed out attempt is retried before giving up", async () => {
    const server = new StatefulHttpMock(() => outage(503));
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 50, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect(server.calls).toHaveLength(2);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort(new Error("already aborted"));
    const server = new StatefulHttpMock();
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow(
      "already aborted"
    );
    expect(server.calls).toHaveLength(0);
  });

  test("cancels a pending backoff sleep when the caller aborts", async () => {
    const server = new StatefulHttpMock(() => outage(503));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 500, maxRetries: 2 });
    const controller = new AbortController();
    const pending = client.operationsList({}, { signal: controller.signal });
    setTimeout(() => controller.abort(new Error("caller gave up")), 20);
    await expect(pending).rejects.toThrow("caller gave up");
    expect(server.calls).toHaveLength(1);
  });

  test("propagates a caller abort raised while the request is in flight", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 5_000, maxRetries: 0 });
    const pending = client.operationsList({}, { signal: controller.signal });
    setTimeout(() => controller.abort(new Error("user cancelled")), 10);
    await expect(pending).rejects.toThrow("user cancelled");
  });
});

/* ------------------------------------------------------------------ */
/* Malformed JSON and empty bodies                                    */
/* ------------------------------------------------------------------ */

describe("chaos: malformed JSON and empty bodies", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = new StatefulHttpMock(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("keeps a truncated error body as text instead of throwing", async () => {
    const server = new StatefulHttpMock(() => new Response('{"code":"Broken', { status: 500 }));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe('{"code":"Broken');
    }
  });

  test("returns undefined for an empty 204 delete", async () => {
    const server = new StatefulHttpMock(() => empty(204));
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.endpointsDeleteIfExists({ ...BASE, endpointName: "www" })).resolves.toBeUndefined();
    expect(recorded(server, 0).method).toBe("DELETE");
  });

  test("returns undefined for an empty 202 long running operation", async () => {
    const server = new StatefulHttpMock(() => empty(202));
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(
      client.endpointsPurgeContent({ ...BASE, endpointName: "www", body: { contentPaths: ["/*"] } })
    ).resolves.toBeUndefined();
    expect(recorded(server, 0).body).toBe(JSON.stringify({ contentPaths: ["/*"] }));
  });

  test("parses a JSON body returned with a 201 create", async () => {
    const created = { ...PROFILE, name: "fresh" };
    const server = new StatefulHttpMock(() => json(created, 201));
    const client = new OrchidClient({ fetch: server.fetch });
    const result = await client.profilesCreate({ ...BASE, body: { location: "westus" } });
    expect(result.name).toBe("fresh");
    expect(recorded(server, 0).headers.get("Content-Type")).toBe("application/json");
  });
});

/* ------------------------------------------------------------------ */
/* Stateful resource lifecycle                                        */
/* ------------------------------------------------------------------ */

describe("chaos: stateful resource lifecycle", () => {
  class CdnRegistry {
    private readonly profiles = new Map<string, Record<string, unknown>>();

    readonly fetch: FetchLike = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const method = init?.method ?? "GET";
      const segments = url.pathname.split("/");
      const name = decodeURIComponent(segments[segments.length - 1] ?? "");
      if (method === "PUT") {
        const body: Record<string, unknown> =
          typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};
        const profile: Record<string, unknown> = {
          id: url.pathname,
          name,
          type: "Microsoft.Cdn/profiles",
          location: body.location,
          properties: { provisioningState: "Succeeded", resourceState: "Active" },
        };
        this.profiles.set(name, profile);
        return json(profile, 201);
      }
      if (method === "GET") {
        const profile = this.profiles.get(name);
        return profile === undefined
          ? json({ code: "NotFound", message: `${name} is gone` }, 404)
          : json(profile);
      }
      if (method === "DELETE") {
        this.profiles.delete(name);
        return empty(204);
      }
      return json({ code: "MethodNotAllowed" }, 405);
    };
  }

  test("create, read, delete and read-after-delete follow the real state", async () => {
    const registry = new CdnRegistry();
    const client = new OrchidClient({ fetch: registry.fetch, maxRetries: 0 });

    const before = await client.profilesGet(BASE).catch((caught: unknown) => caught);
    expect(before instanceof ApiError).toBe(true);
    if (before instanceof ApiError) {
      expect(before.status).toBe(404);
    }

    const created = await client.profilesCreate({ ...BASE, body: { location: "westus" } });
    expect(created.name).toBe("cdn");

    const read = await client.profilesGet(BASE);
    expect(read.location).toBe("westus");

    await expect(client.profilesDeleteIfExists(BASE)).resolves.toBeUndefined();

    const after = await client.profilesGet(BASE).catch((caught: unknown) => caught);
    expect(after instanceof ApiError).toBe(true);
    if (after instanceof ApiError) {
      expect(after.status).toBe(404);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Single-flight OAuth refresh races                                  */
/* ------------------------------------------------------------------ */

describe("chaos: single-flight OAuth refresh races", () => {
  function countingProvider(delayMs: number): { provider: () => Promise<string>; calls: () => number } {
    let calls = 0;
    return {
      provider: async (): Promise<string> => {
        calls += 1;
        const issued = calls;
        await new Promise<void>((resolve) => {
          setTimeout(resolve, delayMs);
        });
        return `token-${issued}`;
      },
      calls: () => calls,
    };
  }

  test("eight concurrent requests share exactly one refresh", async () => {
    const counter = countingProvider(10);
    const server = new StatefulHttpMock(() => json(PROFILE));
    const client = new OrchidClient({ fetch: server.fetch, accessTokenProvider: counter.provider });
    await Promise.all(Array.from({ length: 8 }, () => client.profilesGet(BASE)));
    expect(counter.calls()).toBe(1);
    const authHeaders = new Set(server.calls.map((call) => call.headers.get("Authorization")));
    expect(authHeaders.size).toBe(1);
    expect(authHeaders.has("Bearer token-1")).toBe(true);
  });

  test("a later request refreshes again once the in-flight refresh settled", async () => {
    const counter = countingProvider(1);
    const server = new StatefulHttpMock(() => json(PROFILE));
    const client = new OrchidClient({ fetch: server.fetch, accessTokenProvider: counter.provider });
    await client.profilesGet(BASE);
    await client.profilesGet(BASE);
    expect(counter.calls()).toBe(2);
    expect(recorded(server, 1).headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a failed refresh does not poison the next request", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh endpoint unavailable");
      }
      return "token-recovered";
    };
    const server = new StatefulHttpMock(() => json(PROFILE));
    const client = new OrchidClient({
      fetch: server.fetch,
      accessTokenProvider: provider,
      maxRetries: 0,
    });
    await expect(client.profilesGet(BASE)).rejects.toThrow("refresh endpoint unavailable");
    await expect(client.profilesGet(BASE)).resolves.toEqual(PROFILE);
    expect(attempts).toBe(2);
    expect(recorded(server, 0).headers.get("Authorization")).toBe("Bearer token-recovered");
  });

  test("a retried request re-resolves the token for every attempt", async () => {
    const counter = countingProvider(1);
    const server = new StatefulHttpMock().enqueue(() => outage(503), () => json(PROFILE));
    const client = new OrchidClient({
      fetch: server.fetch,
      accessTokenProvider: counter.provider,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    await expect(client.profilesGet(BASE)).resolves.toEqual(PROFILE);
    expect(counter.calls()).toBe(2);
    expect(recorded(server, 0).headers.get("Authorization")).toBe("Bearer token-1");
    expect(recorded(server, 1).headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("concurrent 429 retries collapse into one refresh per attempt wave", async () => {
    const counter = countingProvider(20);
    const attempts = new Map<string, number>();
    const server = new StatefulHttpMock((url) => {
      const seen = (attempts.get(url.pathname) ?? 0) + 1;
      attempts.set(url.pathname, seen);
      return seen === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PROFILE);
    });
    const client = new OrchidClient({
      fetch: server.fetch,
      accessTokenProvider: counter.provider,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    await Promise.all([
      client.profilesGet({ ...BASE, profileName: "one" }),
      client.profilesGet({ ...BASE, profileName: "two" }),
      client.profilesGet({ ...BASE, profileName: "three" }),
      client.profilesGet({ ...BASE, profileName: "four" }),
    ]);
    expect(server.calls).toHaveLength(8);
    expect(counter.calls()).toBe(2);
    const tokens = server.calls.map((call) => call.headers.get("Authorization"));
    expect(new Set(tokens.slice(0, 4)).size).toBe(1);
    expect(new Set(tokens.slice(4)).size).toBe(1);
    expect(tokens[0]).toBe("Bearer token-1");
    expect(tokens[4]).toBe("Bearer token-2");
  });
});

/* ------------------------------------------------------------------ */
/* MCP server under chaos                                             */
/* ------------------------------------------------------------------ */

describe("chaos: MCP server dispatch under failure", () => {
  test("a circular tool input yields a structured error result", async () => {
    const server = new StatefulHttpMock(() => json(PROFILE));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const circular: Record<string, unknown> = { ...BASE };
    circular.self = circular;
    const result = await mcp.callTool("profiles_get", circular);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("JSON serializable");
    expect(server.calls).toHaveLength(0);
  });

  test("a timed out tool call reports the timeout text", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      });
    const mcp = createMcpServer(new OrchidClient({ fetch: hanging, timeoutMs: 10, maxRetries: 0 }));
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("an exhausted 429 is reported as a status-prefixed error", async () => {
    const server = new StatefulHttpMock(() => json({ code: "TooManyRequests" }, 429));
    const mcp = createMcpServer(
      new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 })
    );
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("an empty 204 delete renders as null text", async () => {
    const server = new StatefulHttpMock(() => empty(204));
    const tools = createMcpTools(new OrchidClient({ fetch: server.fetch }));
    const tool = tools.find((entry) => entry.name === "origins_delete_if_exists");
    if (tool === undefined) {
      throw new Error("origins_delete_if_exists tool missing");
    }
    const result = await tool.handler({ ...BASE, endpointName: "www", originName: "origin1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("a non-object tool input is rejected before any request", async () => {
    const server = new StatefulHttpMock(() => json(PROFILE));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("profiles_get", "not-an-object");
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(server.calls).toHaveLength(0);
  });
});
