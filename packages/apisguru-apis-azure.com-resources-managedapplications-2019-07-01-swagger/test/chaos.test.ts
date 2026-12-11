/**
 * Stateful chaos mock HTTP and OAuth refresh race suite.
 *
 * Every case drives the real SDK/MCP dispatch path against an in-memory
 * transport, so retries, backoff, aborts, timeouts, malformed payloads and
 * single-flight token refreshes are exercised end to end.
 */
import { describe, expect, test } from "bun:test";
import {
  AbortedError,
  ApiError,
  OrchidClient,
  TimeoutError,
  createClient,
  type Application,
  type ApplicationParams,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { createSingleFlight } from "../src/guards";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
  at: number;
}

type Handler = (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>;

function mockFetch(handler: Handler): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      at: Date.now(),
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

/** Transport that never answers on its own and rejects as soon as it is aborted. */
function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        return;
      }
      if (signal.aborted) {
        reject(new Error("aborted"));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    });
}

const APP: Application = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Solutions/applications/myApp",
  kind: "ServiceCatalog",
  name: "myApp",
  properties: { provisioningState: "Created" },
};

const RG_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg" };
const APP_PARAMS: ApplicationParams = { ...RG_PARAMS, applicationName: "myApp" };

const APP_ID = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Solutions/applications/myApp";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** In-memory ARM managed-application store used by the stateful chaos cases. */
function statefulStore(): { fetch: FetchLike; size: () => number } {
  const applications = new Map<string, Application>();
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const segments = url.pathname.split("/").filter((segment) => segment.length > 0);
    const name = segments[segments.length - 1] ?? "";
    if (method === "PUT") {
      const body = JSON.parse(String(init?.body)) as Application;
      const stored: Application = { ...body, name };
      applications.set(name, stored);
      return json(stored, 201);
    }
    if (method === "PATCH") {
      const existing = applications.get(name);
      if (!existing) {
        return json({ errorCode: "NotFound" }, 404);
      }
      const patch = JSON.parse(String(init?.body)) as Partial<Application>;
      const merged: Application = { ...existing, ...patch, name };
      applications.set(name, merged);
      return json(merged);
    }
    if (method === "GET") {
      const existing = applications.get(name);
      return existing ? json(existing) : json({ errorCode: "NotFound" }, 404);
    }
    if (method === "DELETE") {
      if (!applications.delete(name)) {
        return json({ errorCode: "NotFound" }, 404);
      }
      return new Response(null, { status: 204 });
    }
    return json({ errorCode: "MethodNotAllowed" }, 405);
  };
  return { fetch: fetchImpl, size: () => applications.size };
}

describe("chaos: 429 rate limits and Retry-After backoff", () => {
  test("honours a fractional Retry-After delay before retrying a 429", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0.05" }) : json(APP)
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.applicationsGet(APP_PARAMS);
    expect(result).toEqual(APP);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
    expect(calls).toHaveLength(2);
  });

  test("treats an HTTP-date Retry-After in the past as no delay", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": past }) : json(APP)
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    await expect(client.applicationsGet(APP_PARAMS)).resolves.toEqual(APP);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(calls).toHaveLength(2);
  });

  test("falls back to exponential backoff for an unparsable Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "not-a-date" }) : json(APP)
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 2 });
    await expect(client.applicationsGet(APP_PARAMS)).resolves.toEqual(APP);
    expect(calls).toHaveLength(2);
  });

  test("surfaces the 429 ApiError body after exhausting retries", async () => {
    const body = { code: "TooManyRequests", message: "quota" };
    const { fetch, calls } = mockFetch(() => json(body, 429));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(2);
  });

  test("keeps backing off when every Retry-After is capped", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "quota" }, 429, { "Retry-After": "3600" }));
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const controller = new AbortController();
    const pending = client.applicationsGet(APP_PARAMS, { signal: controller.signal });
    setTimeout(() => controller.abort(), 30);
    const started = Date.now();
    await expect(pending).rejects.toBeInstanceOf(AbortedError);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries a 502 gateway failure", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorCode: "BadGateway" }, 502) : json(APP)
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.applicationsGet(APP_PARAMS)).resolves.toEqual(APP);
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 service unavailable", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorCode: "Unavailable" }, 503) : json(APP)
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.applicationsGet(APP_PARAMS)).resolves.toEqual(APP);
    expect(calls).toHaveLength(2);
  });

  test("retries a 504 gateway timeout", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorCode: "Timeout" }, 504) : json(APP)
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.applicationsGet(APP_PARAMS)).resolves.toEqual(APP);
    expect(calls).toHaveLength(2);
  });

  test("recovers after a full outage window of mixed 502/503/504", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({}, 502);
      if (call === 2) return json({}, 503);
      if (call === 3) return json({}, 504);
      return json(APP);
    });
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.applicationsGet(APP_PARAMS)).resolves.toEqual(APP);
    expect(calls).toHaveLength(4);
  });

  test("does not retry a non-retryable 500", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "InternalError" }, 500));
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: AbortController timeouts and cancellation", () => {
  test("raises TimeoutError when an attempt exceeds timeoutMs", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timeoutMs).toBe(5);
      expect(error.message).toContain("timed out");
    }
  });

  test("retries after a timeout and succeeds on the next attempt", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempts += 1;
      if (attempts === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        });
      }
      return Promise.resolve(json(APP));
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.applicationsGet(APP_PARAMS)).resolves.toEqual(APP);
    expect(attempts).toBe(2);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const { fetch, calls } = mockFetch(() => json(APP));
    const client = new OrchidClient({ fetch });
    const controller = new AbortController();
    controller.abort();
    await expect(client.applicationsGet(APP_PARAMS, { signal: controller.signal })).rejects.toBeInstanceOf(
      AbortedError
    );
    expect(calls).toHaveLength(0);
  });

  test("aborts an in-flight request when the caller aborts", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.applicationsGet(APP_PARAMS, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toBeInstanceOf(AbortedError);
  });

  test("keeps the result of a request that completed before the abort", async () => {
    const { fetch, calls } = mockFetch(() => json(APP));
    const client = new OrchidClient({ fetch });
    const controller = new AbortController();
    await expect(client.applicationsGet(APP_PARAMS, { signal: controller.signal })).resolves.toEqual(APP);
    controller.abort();
    await delay(5);
    await expect(client.applicationsGet(APP_PARAMS, { signal: controller.signal })).rejects.toBeInstanceOf(
      AbortedError
    );
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
      expect(error.body).toBe("{not-json");
    }
  });

  test("preserves the raw text body of a malformed error response", async () => {
    const { fetch } = mockFetch(() => new Response("<html>bad gateway</html>", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("returns undefined for an empty 204 delete response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.applicationsDelete(APP_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("returns undefined for an empty 200 body", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.listOperations()).resolves.toBeUndefined();
  });

  test("returns undefined for an empty 202 long-running operation", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 202, headers: { Location: "https://management.azure.com/operations/1" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.applicationsRefreshPermissions(APP_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
  });

  test("parses JSON text even when the server labels it text/plain", async () => {
    const { fetch } = mockFetch(
      () => new Response(JSON.stringify(APP), { status: 200, headers: { "Content-Type": "text/plain" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.applicationsGet(APP_PARAMS)).resolves.toEqual(APP);
  });

  test("reports an empty error body without inventing a payload", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 404 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.applicationsGet(APP_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toBeUndefined();
    }
  });
});

describe("chaos: OAuth refresh races", () => {
  test("coalesces a concurrent burst across endpoints into one refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json(APP));
    const client = createClient({
      fetch,
      getAccessToken: async () => {
        refreshes += 1;
        await delay(5);
        return "fresh-token";
      },
    });
    await Promise.all([
      ...Array.from({ length: 6 }, () => client.applicationsGet(APP_PARAMS)),
      ...Array.from({ length: 3 }, () => client.applicationsListByResourceGroup(RG_PARAMS)),
      ...Array.from({ length: 3 }, () => client.listOperations()),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(12);
  });

  test("propagates a failed refresh to every waiter and retries on the next call", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json(APP));
    const client = createClient({
      fetch,
      maxRetries: 0,
      getAccessToken: async () => {
        refreshes += 1;
        if (refreshes === 1) {
          throw new Error("refresh rejected");
        }
        return "token-2";
      },
    });
    const outcomes = await Promise.all(
      Array.from({ length: 4 }, () => client.applicationsGet(APP_PARAMS).catch((err: unknown) => err))
    );
    expect(refreshes).toBe(1);
    for (const outcome of outcomes) {
      expect(outcome instanceof Error).toBe(true);
    }
    await expect(client.applicationsGet(APP_PARAMS)).resolves.toEqual(APP);
    expect(refreshes).toBe(2);
  });

  test("gives every concurrent request the same resolved token", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => json(APP));
    const client = createClient({
      fetch,
      getAccessToken: async () => {
        issued += 1;
        await delay(5);
        return `token-${issued}`;
      },
    });
    await Promise.all(Array.from({ length: 10 }, () => client.applicationsGet(APP_PARAMS)));
    const values = calls.map((call) => call.headers.get("Authorization"));
    expect(new Set(values)).toEqual(new Set(["Bearer token-1"]));
  });

  test("refreshes again for a later burst after the first settles", async () => {
    let runs = 0;
    const flight = createSingleFlight(async () => {
      runs += 1;
      await delay(2);
      return runs;
    });
    expect(await Promise.all([flight(), flight(), flight()])).toEqual([1, 1, 1]);
    expect(await flight()).toBe(2);
    expect(runs).toBe(2);
  });

  test("never refreshes when a static access token is configured", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json(APP));
    const client = createClient({
      fetch,
      accessToken: "static-token",
      getAccessToken: async () => {
        refreshes += 1;
        return "unused";
      },
    });
    await client.applicationsGet(APP_PARAMS);
    expect(refreshes).toBe(0);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
  });
});

describe("chaos: stateful mock HTTP server", () => {
  test("round-trips create, read and delete against evolving state", async () => {
    const store = statefulStore();
    const client = createClient({ fetch: store.fetch });
    expect(store.size()).toBe(0);
    const created = await client.applicationsCreateOrUpdate({ ...APP_PARAMS, body: APP });
    expect(created.name).toBe("myApp");
    expect(store.size()).toBe(1);
    await expect(client.applicationsGet(APP_PARAMS)).resolves.toEqual(created);
    await client.applicationsDelete(APP_PARAMS);
    expect(store.size()).toBe(0);
  });

  test("a deleted application yields a 404 ApiError", async () => {
    const store = statefulStore();
    const client = createClient({ fetch: store.fetch, maxRetries: 0 });
    await client.applicationsCreateOrUpdate({ ...APP_PARAMS, body: APP });
    await client.applicationsDelete(APP_PARAMS);
    const error = await client.applicationsGet(APP_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ errorCode: "NotFound" });
    }
  });

  test("patch merges into the stored resource", async () => {
    const store = statefulStore();
    const client = createClient({ fetch: store.fetch });
    await client.applicationsCreateOrUpdate({ ...APP_PARAMS, body: APP });
    const patched = await client.applicationsUpdate({
      ...APP_PARAMS,
      body: { tags: { env: "chaos" } },
    });
    expect(patched.tags).toEqual({ env: "chaos" });
    expect(patched.kind).toBe("ServiceCatalog");
  });

  test("by-id operations address the stored resource", async () => {
    const store = statefulStore();
    const client = createClient({ fetch: store.fetch });
    await client.applicationsCreateOrUpdateById({ applicationId: APP_ID, body: APP });
    const fetched = await client.applicationsGetById({ applicationId: APP_ID });
    expect(fetched.name).toBe("myApp");
    await client.applicationsDeleteById({ applicationId: APP_ID });
    expect(store.size()).toBe(0);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool drives the stateful store end to end", async () => {
    const store = statefulStore();
    const tools = createMcpTools(createClient({ fetch: store.fetch }));
    const create = tools.find((tool) => tool.name === "applications_create_or_update");
    const get = tools.find((tool) => tool.name === "applications_get");
    if (!create || !get) {
      throw new Error("managed application tools missing");
    }
    const created = await create.handler({ ...APP_PARAMS, body: { kind: "ServiceCatalog", properties: {} } });
    expect(created.isError).toBeUndefined();
    expect(store.size()).toBe(1);
    const fetched = await get.handler(APP_PARAMS);
    expect(fetched.isError).toBeUndefined();
    expect(JSON.parse(fetched.content[0]?.text ?? "{}").name).toBe("myApp");
  });

  test("MCP tool retries a 429 and returns the payload", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json(APP)
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 }));
    const result = await server.callTool("applications_get", APP_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("myApp");
    expect(calls).toHaveLength(2);
  });

  test("MCP tool reports a timeout as an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 }));
    const result = await server.callTool("applications_get", APP_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("MCP concurrent calls share one OAuth refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json(APP));
    const server = createMcpServer(
      createClient({
        fetch,
        getAccessToken: async () => {
          refreshes += 1;
          await delay(5);
          return "mcp-token";
        },
      })
    );
    await Promise.all(Array.from({ length: 8 }, () => server.callTool("applications_get", APP_PARAMS)));
    expect(refreshes).toBe(1);
  });

  test("MCP tool surfaces a 503 after retries are exhausted", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "Unavailable" }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("list_operations", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });
});
