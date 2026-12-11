import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Call {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  at: number;
  signal: AbortSignal | undefined;
}

function mockFetch(
  handler: (url: URL, call: number, init: RequestInit | undefined) => Response | Promise<Response>
): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    if (init?.signal?.aborted) {
      // Web Standard fetch rejects immediately and performs no network I/O.
      throw abortError();
    }
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      at: Date.now(),
      signal: init?.signal ?? undefined,
    });
    return handler(url, calls.length, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function abortError(): Error {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
}

/** A request that never settles until its AbortSignal fires (models a hung upstream). */
function hang(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      return;
    }
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    signal.addEventListener("abort", () => reject(abortError()), { once: true });
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "myResourceGroup";
const REGISTRY = "myRegistry";
const scope = { subscriptionId: SUB, resourceGroupName: RG, registryName: REGISTRY };

describe("chaos: 429 rate limits and Retry-After backoff", () => {
  test("429 with Retry-After waits before the retry succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests", message: "slow down" } }, 429, { "Retry-After": "1" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tasksList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
    expect((calls[1]?.at ?? 0) - (calls[0]?.at ?? 0)).toBeGreaterThanOrEqual(900);
  });

  test("Retry-After is capped so a hostile header cannot stall the client", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "3600" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    await expect(client.tasksList(scope)).resolves.toEqual({ value: [] });
    const elapsed = Date.now() - started;
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(1900);
    expect(elapsed).toBeLessThan(3000);
  });

  test("429 without Retry-After falls back to growing exponential delays", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call < 3 ? json({ error: { code: "TooManyRequests" } }, 429) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 40, maxRetries: 3 });
    await expect(client.tasksList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(3);
    const firstGap = (calls[1]?.at ?? 0) - (calls[0]?.at ?? 0);
    const secondGap = (calls[2]?.at ?? 0) - (calls[1]?.at ?? 0);
    expect(firstGap).toBeGreaterThanOrEqual(30);
    expect(secondGap).toBeGreaterThanOrEqual(70);
  });

  test("exhausted 429 surfaces an ApiError carrying status and body", async () => {
    const payload = { error: { code: "TooManyRequests", message: "slow down" } };
    const { fetch, calls } = mockFetch(() => json(payload, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tasksList(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual(payload);
    }
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: transient outages and network faults", () => {
  test("retries 502 once and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ error: { code: "BadGateway" } }, 502) : json({ value: [{ name: "run1" }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.runsList(scope)).resolves.toEqual({ value: [{ name: "run1" }] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 twice before the third attempt succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call <= 2 ? json({ error: { code: "Unavailable" } }, 503) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.taskRunsList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(3);
  });

  test("exhausted 504 raises ApiError with the gateway status", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "GatewayTimeout" } }, 504));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.tasksList(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(3);
  });

  test("retries a thrown network error and recovers", async () => {
    const { fetch, calls } = mockFetch((_url, call) => {
      if (call === 1) {
        throw new TypeError("network down");
      }
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.tasksList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("rethrows the last network error when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => {
      throw new TypeError("network down");
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tasksList(scope)).rejects.toThrow("network down");
    expect(calls).toHaveLength(3);
  });

  test("does not retry a 500 server error", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "InternalError" } }, 500));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.tasksList(scope)).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 404 and keeps the parsed error body", async () => {
    const payload = { error: { code: "NotFound", message: "missing registry" } };
    const { fetch, calls } = mockFetch(() => json(payload, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    const error = await client.tasksGet(scope, "myTask").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual(payload);
    }
    expect(calls).toHaveLength(1);
  });

  test("replays the identical JSON body on every retry attempt", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ error: { code: "Unavailable" } }, 503) : json({ name: "run1" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    await client.runsUpdate(scope, "run1", { isArchiveEnabled: true });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.body).toBe(JSON.stringify({ isArchiveEnabled: true }));
    expect(calls[1]?.body).toBe(calls[0]?.body);
  });
});

describe("chaos: AbortController timeouts and caller aborts", () => {
  test("per-attempt timeout aborts a hung request and retries with a fresh controller", async () => {
    const { fetch, calls } = mockFetch((_url, call, init) => (call === 1 ? hang(init) : json({ value: [] })));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      timeoutMs: 20,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    await expect(client.tasksList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.signal?.aborted).toBe(true);
    expect(calls[1]?.signal?.aborted).toBe(false);
  });

  test("a caller abort stops retries immediately", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch((_url, _call, init) => {
      setTimeout(() => controller.abort(), 5);
      return hang(init);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.tasksList(scope, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).name).toBe("AbortError");
    expect(calls).toHaveLength(1);
  });

  test("an already aborted signal never reaches the network", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const error = await client.tasksList(scope, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).name).toBe("AbortError");
    expect(calls).toHaveLength(0);
  });

  test("a fast response is not cancelled by the timeout timer", async () => {
    const { fetch } = mockFetch(async () => {
      await delay(5);
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB, timeoutMs: 500 });
    await expect(client.tasksList(scope)).resolves.toEqual({ value: [] });
  });
});

describe("chaos: malformed and hostile payloads", () => {
  test("malformed JSON on a 2xx response raises a typed ApiError", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    const error = await client.taskRunsList(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("malformed JSON on an error response is kept as a redacted string body", async () => {
    const { fetch } = mockFetch(() => new Response("<html>denied token=leaked-value</html>", { status: 400 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    const error = await client.tasksList(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(typeof error.body).toBe("string");
      expect(String(error.body)).toContain("<html>denied");
      expect(String(error.body)).not.toContain("leaked-value");
    }
  });

  test("empty 204 and empty 200 bodies resolve to undefined", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? new Response(null, { status: 204 }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.tasksDelete(scope, "myTask")).resolves.toBeUndefined();
    await expect(client.runsCancel(scope, "run1")).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("an oversized response payload is rejected before parsing", async () => {
    const { fetch } = mockFetch(() => new Response("x".repeat(4 * 1024 * 1024 + 16), { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.tasksList(scope)).rejects.toThrow("Response payload too large");
  });

  test("a prototype-polluted response is rejected", async () => {
    const { fetch } = mockFetch(() => new Response('{"value":[],"__proto__":{"polluted":true}}', { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.tasksList(scope)).rejects.toThrow("Prototype pollution");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("a 201 created response is decoded like a 200", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "myTask", location: "eastus" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const created = await client.tasksCreate(scope, "myTask", { location: "eastus" });
    expect(created.name).toBe("myTask");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("pathologically nested JSON is rejected at the depth limit", async () => {
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = [deep];
    }
    const { fetch } = mockFetch(() => json(deep));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.tasksList(scope)).rejects.toThrow("Prototype pollution vector rejected: <max-depth>");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("eight concurrent calls share exactly one refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      getToken: async () => {
        refreshes += 1;
        const issued = refreshes;
        await delay(10);
        return `token-${issued}`;
      },
    });
    await Promise.all([
      client.tasksList(scope),
      client.runsList(scope),
      client.taskRunsList(scope),
      client.tasksGet(scope, "myTask"),
      client.taskRunsGet(scope, "myRun"),
      client.registriesGetBuildSourceUploadUrl(scope),
      client.runsGetLogSasUrl(scope, "run1"),
      client.tasksList(scope),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(8);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a cached token is reused across sequential calls", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      getToken: async () => {
        refreshes += 1;
        return "cached-token";
      },
    });
    await client.tasksList(scope);
    await client.tasksList(scope);
    await client.tasksList(scope);
    expect(refreshes).toBe(1);
  });

  test("a failed refresh is not cached and the next caller retries it", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "good-token";
      },
    });
    await expect(client.tasksList(scope)).rejects.toThrow("refresh failed");
    await expect(client.tasksList(scope)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("concurrent callers all observe a failed refresh and can retry afterwards", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      getToken: async () => {
        attempts += 1;
        await delay(5);
        if (attempts === 1) {
          throw new Error("refresh boom");
        }
        return "recovered-token";
      },
    });
    const settled = await Promise.allSettled([client.tasksList(scope), client.tasksList(scope)]);
    expect(settled.map((entry) => entry.status)).toEqual(["rejected", "rejected"]);
    await expect(client.tasksList(scope)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("a CRLF-injected bearer token is rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      getToken: async () => `abc\r\nX-Evil: 1`,
    });
    await expect(client.tasksList(scope)).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("an MCP tool rides through a 429 retry and returns JSON text", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 }));
    const result = await server.callTool("tasks_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      registryName: REGISTRY,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [] }));
    expect(calls).toHaveLength(2);
  });

  test("an MCP tool reports malformed JSON as an error result", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 }));
    const result = await server.callTool("runs_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      registryName: REGISTRY,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("concurrent MCP tools share a single OAuth refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(
      new OrchidClient({
        fetch,
        subscriptionId: SUB,
        getToken: async () => {
          refreshes += 1;
          await delay(10);
          return "mcp-token";
        },
      })
    );
    const input = { subscriptionId: SUB, resourceGroupName: RG, registryName: REGISTRY };
    await Promise.all([
      server.callTool("tasks_list", input),
      server.callTool("task_runs_list", input),
      server.callTool("runs_list", input),
      server.callTool("registries_get_build_source_upload_url", input),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer mcp-token");
    }
  });
});
