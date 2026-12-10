import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { HardenedOrchidClient } from "../src/hardened";
import { createMcpServer } from "../src/mcp";
import { TokenMutex } from "../src/security";

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", factoryName: "f1" };

interface Call {
  url: string;
  method: string;
  headers: Headers;
}

type Handler = (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>;

function statefulFetch(handler: Handler): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

function hanging(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (signal === undefined || signal === null) {
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted")));
  });
}

describe("chaos: rate limiting and transient outages", () => {
  test("retries 429 with a fractional Retry-After and then succeeds", async () => {
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0.001" }) : json({ name: "f1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.factoriesGet(SCOPE)).resolves.toEqual({ name: "f1" });
    expect(calls).toHaveLength(2);
  });

  test("honours the Retry-After delay before the next attempt", async () => {
    const { fetch } = statefulFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0.05" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = performance.now();
    await client.operationsList();
    expect(performance.now() - started).toBeGreaterThanOrEqual(20);
  });

  test("surfaces ApiError when 429 retries are exhausted", async () => {
    const { fetch, calls } = statefulFetch(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0.001" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(calls).toHaveLength(3);
  });

  test("falls back to exponential backoff for an HTTP-date Retry-After", async () => {
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : json({ name: "f1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.factoriesGet(SCOPE)).resolves.toEqual({ name: "f1" });
    expect(calls).toHaveLength(2);
  });

  test("retries a 502 gateway failure", async () => {
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call === 1 ? json({ code: "BadGateway" }, 502) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 outage", async () => {
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call === 1 ? json({ code: "Unavailable" }, 503) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries a 504 gateway timeout", async () => {
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call === 1 ? json({ code: "GatewayTimeout" }, 504) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries a network failure and then succeeds", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("ECONNRESET");
      }
      return json({ value: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
  });

  test("rethrows the network failure once retries are exhausted", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      throw new Error("ENOTFOUND");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).rejects.toThrow("ENOTFOUND");
    expect(calls).toBe(2);
  });
});

describe("chaos: timeouts and caller aborts", () => {
  test("AbortController timeout rejects a hung request", async () => {
    const fetchImpl: FetchLike = (_input, init) => hanging(init);
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("aborted");
  });

  test("timeout retries the hung attempt and then succeeds", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      calls += 1;
      if (calls === 1) {
        return hanging(init);
      }
      return Promise.resolve(json({ value: [] }));
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
  });

  test("an already-aborted caller signal prevents any request", async () => {
    const controller = new AbortController();
    controller.abort(new Error("pre-aborted"));
    const { fetch, calls } = statefulFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("pre-aborted");
    expect(calls).toHaveLength(0);
  });

  test("a caller abort is never retried", async () => {
    const controller = new AbortController();
    const { fetch, calls } = statefulFetch((_url, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    });
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = statefulFetch(() => new Response('{"value": [', { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("keeps the raw body when an error response is not JSON", async () => {
    const { fetch } = statefulFetch(
      () => new Response("<html>upstream exploded</html>", { status: 500, headers: { "Content-Type": "text/html" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>upstream exploded</html>");
    }
  });

  test("treats an empty 204 response as undefined", async () => {
    const { fetch, calls } = statefulFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.pipelinesDelete({ ...SCOPE, pipelineName: "p1" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("treats an empty 200 body as undefined", async () => {
    const { fetch } = statefulFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.triggersStart({ ...SCOPE, triggerName: "t1" })).resolves.toBeUndefined();
  });
});

describe("chaos: stateful mock service", () => {
  function crudServer(): { fetch: FetchLike; store: Map<string, unknown> } {
    const store = new Map<string, unknown>();
    const fetchImpl: FetchLike = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const key = url.pathname;
      const method = init?.method ?? "GET";
      if (method === "PUT") {
        const body = typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : {};
        store.set(key, body);
        return json(body);
      }
      if (method === "DELETE") {
        if (!store.has(key)) {
          return json({ code: "NotFound" }, 404);
        }
        store.delete(key);
        return new Response(null, { status: 204 });
      }
      if (!store.has(key)) {
        return json({ code: "NotFound", message: "missing" }, 404);
      }
      return json(store.get(key));
    };
    return { fetch: fetchImpl, store };
  }

  test("create, read, delete, then 404 on a stateful mock", async () => {
    const { fetch, store } = crudServer();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const created = await client.pipelinesCreateOrUpdate({ ...SCOPE, pipelineName: "p1" }, { name: "p1", properties: {} });
    expect(created).toEqual({ name: "p1", properties: {} });
    expect(store.size).toBe(1);
    await expect(client.pipelinesGet({ ...SCOPE, pipelineName: "p1" })).resolves.toEqual({
      name: "p1",
      properties: {},
    });
    await expect(client.pipelinesDelete({ ...SCOPE, pipelineName: "p1" })).resolves.toBeUndefined();
    expect(store.size).toBe(0);
    const error = await client.pipelinesGet({ ...SCOPE, pipelineName: "p1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ code: "NotFound", message: "missing" });
    }
  });

  test("does not retry a 404 from the stateful mock", async () => {
    const { fetch } = crudServer();
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.datasetsGet({ ...SCOPE, datasetName: "missing" })).rejects.toThrow("HTTP 404");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempts = 0;
    const mutex = new TokenMutex(async () => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      if (attempts === 1) {
        throw new Error("identity unavailable");
      }
      return `token-${attempts}`;
    });
    const outcomes = await Promise.allSettled([mutex.get(), mutex.get(), mutex.get()]);
    expect(outcomes.every((outcome) => outcome.status === "rejected")).toBe(true);
    expect(mutex.refreshCount).toBe(1);
    await expect(mutex.get()).resolves.toBe("token-2");
    expect(mutex.refreshCount).toBe(2);
  });

  test("fifty concurrent callers share exactly one refresh", async () => {
    let refreshes = 0;
    const mutex = new TokenMutex(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 3));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all(Array.from({ length: 50 }, () => mutex.get()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("hardened client keeps one refresh across retried 429 bursts", async () => {
    let refreshes = 0;
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call <= 2 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0.001" }) : json({ value: [] })
    );
    const client = new HardenedOrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 2,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all([client.operationsList(), client.operationsList()]);
    expect(results).toEqual([{ value: [] }, { value: [] }]);
    expect(refreshes).toBe(1);
    expect(client.tokenRefreshes).toBe(1);
    expect(calls.length).toBeGreaterThanOrEqual(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool retries a 503 and then returns data", async () => {
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call === 1 ? json({ code: "Unavailable" }, 503) : json({ value: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [] }));
    expect(calls).toHaveLength(2);
  });

  test("MCP tool surfaces the exhausted 503 status", async () => {
    const { fetch } = statefulFetch(() => json({ code: "Unavailable" }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("factories_list", { subscriptionId: "sub" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });
});
