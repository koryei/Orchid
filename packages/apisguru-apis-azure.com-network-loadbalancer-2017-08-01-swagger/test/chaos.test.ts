import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  TimeoutError,
  type FetchLike,
  type TokenSource,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

type FetchHandler = (
  call: RecordedCall,
  init: RequestInit | undefined,
  index: number
) => Response | Promise<Response>;

function mockFetch(handler: FetchHandler): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: RecordedCall = {
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    return handler(call, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function hangUntilAbort(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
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

interface TokenHarness {
  readonly auth: TokenSource;
  readonly refreshCount: () => number;
  readonly tokenReads: () => number;
  readonly expire: () => void;
}

function tokenHarness(delayMs = 5): TokenHarness {
  let token: string | undefined = "stale";
  let refreshes = 0;
  let reads = 0;
  const auth: TokenSource = {
    getToken: () => {
      reads += 1;
      return token;
    },
    refresh: async () => {
      refreshes += 1;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, delayMs);
      });
      token = `fresh-${refreshes}`;
      return token;
    },
  };
  return {
    auth,
    refreshCount: () => refreshes,
    tokenReads: () => reads,
    expire: () => {
      token = "stale";
    },
  };
}

function authFetch(): { fetch: FetchLike; calls: RecordedCall[] } {
  return mockFetch((call) => {
    const header = call.headers.get("Authorization") ?? "";
    return header.startsWith("Bearer fresh")
      ? jsonResponse({ value: [] })
      : jsonResponse({ message: "token expired" }, 401);
  });
}

const LB_OPTIONS = { resourceGroupName: "rg1", loadBalancerName: "lb" } as const;
const SUB_URL = "/subscriptions/subid/providers/Microsoft.Network/loadBalancers";

describe("chaos: rate limiting", () => {
  test("429 with Retry-After seconds backs off for that long before succeeding", async () => {
    const { fetch, calls } = mockFetch((_call, _init, index) =>
      index === 1
        ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0.05" })
        : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.listAllLoadBalancers();
    const elapsed = Date.now() - started;
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("429 without Retry-After falls back to linear backoff", async () => {
    let failures = 3;
    const { fetch, calls } = mockFetch(() => {
      if (failures > 0) {
        failures -= 1;
        return jsonResponse({ message: "slow down" }, 429);
      }
      return jsonResponse({ value: [] });
    });
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 5,
      maxRetries: 3,
    });
    const result = await client.listAllLoadBalancers();
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(4);
  });

  test("exhausted 429 surfaces ApiError with a capped retryAfter hint", async () => {
    const { fetch } = mockFetch(() =>
      jsonResponse({ message: "quota" }, 429, { "Retry-After": "100" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    const error = await client.listAllLoadBalancers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.retryAfterMs).toBe(2000);
      expect(error.body).toEqual({ message: "quota" });
    }
  });

  test("Retry-After HTTP-date is parsed into the retry hint", async () => {
    const retryAt = new Date(Date.now() + 1000).toUTCString();
    const { fetch } = mockFetch(() =>
      jsonResponse({ message: "quota" }, 429, { "Retry-After": retryAt })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    const error = await client.listAllLoadBalancers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.retryAfterMs).toBeGreaterThan(0);
      expect(error.retryAfterMs).toBeLessThanOrEqual(2000);
    }
  });

  test("Retry-After in the past yields no retry hint", async () => {
    const retryAt = new Date(Date.now() - 60_000).toUTCString();
    const { fetch } = mockFetch(() =>
      jsonResponse({ message: "quota" }, 429, { "Retry-After": retryAt })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    const error = await client.listAllLoadBalancers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.retryAfterMs).toBeUndefined();
    }
  });
});

describe("chaos: transient outages", () => {
  test("502 gateway error is retried transparently", async () => {
    const { fetch, calls } = mockFetch((_call, _init, index) =>
      index === 1 ? jsonResponse({ message: "bad gateway" }, 502) : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    expect(await client.listAllLoadBalancers()).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("stateful 503 to 200 transition is observed by the retry loop", async () => {
    let state = "unavailable";
    const { fetch, calls } = mockFetch(() => {
      if (state === "unavailable") {
        state = "recovering";
        return jsonResponse({ message: "service unavailable" }, 503);
      }
      state = "healthy";
      return jsonResponse({ value: [{ name: "lb" }] });
    });
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    const result = await client.listLoadBalancers({ ...LB_OPTIONS });
    expect(result).toEqual({ value: [{ name: "lb" }] });
    expect(state).toBe("healthy");
    expect(calls).toHaveLength(2);
  });

  test("504 retries are exhausted into an ApiError", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ message: "timeout upstream" }, 504)
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const error = await client.listAllLoadBalancers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(3);
  });

  test("500 server errors are not retried", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ message: "boom" }, 500));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.listAllLoadBalancers()).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("network failures are retried before succeeding", async () => {
    const { fetch, calls } = mockFetch((_call, _init, index) => {
      if (index === 1) {
        throw new Error("ECONNRESET");
      }
      return jsonResponse({ value: [] });
    });
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    expect(await client.listAllLoadBalancers()).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("exhausted network failures rethrow the original error", async () => {
    const { fetch, calls } = mockFetch(() => {
      throw new Error("ECONNRESET");
    });
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    await expect(client.listAllLoadBalancers()).rejects.toThrow("ECONNRESET");
    expect(calls).toHaveLength(2);
  });

  test("retry budget is per call and resets between calls", async () => {
    const { fetch, calls } = mockFetch((_call, _init, index) =>
      index === 1 || index === 3
        ? jsonResponse({ message: "flaky" }, 503)
        : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    expect(await client.listAllLoadBalancers()).toEqual({ value: [] });
    expect(await client.listAllLoadBalancers()).toEqual({ value: [] });
    expect(calls).toHaveLength(4);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging request aborts with TimeoutError", async () => {
    const { fetch } = mockFetch((_call, init) => hangUntilAbort(init));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      timeoutMs: 5,
      maxRetries: 0,
    });
    const error = await client.listAllLoadBalancers().catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.message).toContain(SUB_URL);
    }
  });

  test("a timeout is retried and can then succeed", async () => {
    const { fetch, calls } = mockFetch((_call, init, index) =>
      index === 1 ? hangUntilAbort(init) : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      timeoutMs: 5,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    expect(await client.listAllLoadBalancers()).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("a pre-aborted caller signal rejects without any fetch", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(
      client.listAllLoadBalancers({ signal: controller.signal })
    ).rejects.toThrow("Request aborted");
    expect(calls).toHaveLength(0);
  });

  test("a mid-flight caller abort cancels the request without retrying", async () => {
    const { fetch, calls } = mockFetch((_call, init) => hangUntilAbort(init));
    const controller = new AbortController();
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      timeoutMs: 5_000,
      maxRetries: 3,
    });
    setTimeout(() => controller.abort(), 1);
    await expect(
      client.listAllLoadBalancers({ signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: payload corruption", () => {
  test("malformed JSON on a 200 response raises ApiError", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    const error = await client.listAllLoadBalancers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("malformed JSON on an error response is preserved as raw text", async () => {
    const { fetch } = mockFetch(() => new Response("<html>oops</html>", { status: 500 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    const error = await client.listAllLoadBalancers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>oops</html>");
    }
  });

  test("empty 204 responses resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.deleteLoadBalancer({ ...LB_OPTIONS })).resolves.toBeUndefined();
  });

  test("empty 200 bodies resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    expect(await client.listAllLoadBalancers()).toBeUndefined();
  });

  test("truncated JSON on a retryable response is recovered on the next attempt", async () => {
    const { fetch, calls } = mockFetch((_call, _init, index) =>
      index === 1
        ? new Response('{"value": [', { status: 503 })
        : jsonResponse({ value: [{ name: "lb" }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    expect(await client.listAllLoadBalancers()).toEqual({ value: [{ name: "lb" }] });
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent 401 responses share a single-flight refresh", async () => {
    const harness = tokenHarness();
    const { fetch, calls } = authFetch();
    const client = new OrchidClient({ fetch, subscriptionId: "subid", auth: harness.auth });
    const results = await Promise.all([
      client.listAllLoadBalancers(),
      client.listAllLoadBalancers(),
      client.listAllLoadBalancers(),
      client.listAllLoadBalancers(),
      client.listAllLoadBalancers(),
    ]);
    expect(results).toHaveLength(5);
    expect(harness.refreshCount()).toBe(1);
    expect(calls).toHaveLength(10);
  });

  test("a later expiry triggers a second refresh after the first settled", async () => {
    const harness = tokenHarness(1);
    const { fetch } = authFetch();
    const client = new OrchidClient({ fetch, subscriptionId: "subid", auth: harness.auth });
    await client.listAllLoadBalancers();
    expect(harness.refreshCount()).toBe(1);
    harness.expire();
    await client.listAllLoadBalancers();
    expect(harness.refreshCount()).toBe(2);
  });

  test("401 without a refresh handler surfaces ApiError", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ message: "expired" }, 401));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      accessToken: "stale",
    });
    const error = await client.listAllLoadBalancers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(calls).toHaveLength(1);
  });

  test("token source is consulted on every attempt", async () => {
    const harness = tokenHarness(1);
    const { fetch } = mockFetch((_call, _init, index) =>
      index === 1 ? jsonResponse({ message: "flaky" }, 503) : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      auth: harness.auth,
      baseDelayMs: 1,
    });
    await client.listAllLoadBalancers();
    expect(harness.tokenReads()).toBe(2);
  });

  test("a rejected refresh propagates and the next request can refresh again", async () => {
    let token: string | undefined = "stale";
    let attempts = 0;
    const auth: TokenSource = {
      getToken: () => token,
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh endpoint down");
        }
        token = "fresh-1";
        return token;
      },
    };
    const { fetch } = authFetch();
    const client = new OrchidClient({ fetch, subscriptionId: "subid", auth });
    await expect(client.listAllLoadBalancers()).rejects.toThrow("refresh endpoint down");
    expect(await client.listAllLoadBalancers()).toEqual({ value: [] });
    expect(attempts).toBe(2);
  });
});

describe("chaos: hostile input", () => {
  test("path traversal in a child resource name stays percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "probe1" }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.getLoadBalancerProbe({
      ...LB_OPTIONS,
      childResourceName: "../../admin",
    });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.endsWith("/probes/..%2F..%2Fadmin")).toBe(true);
    expect(pathname.split("/").includes("..")).toBe(false);
  });

  test("CRLF injection in the access token is rejected", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      accessToken: "abc\r\nX-Evil: 1",
      maxRetries: 0,
    });
    await expect(client.listAllLoadBalancers()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("empty path segments are rejected before any fetch", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(
      client.getLoadBalancer({ resourceGroupName: "rg1", loadBalancerName: "" })
    ).rejects.toThrow("Path parameter must not be empty");
    expect(calls).toHaveLength(0);
  });

  test("missing subscription id is rejected before any fetch", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listAllLoadBalancers()).rejects.toThrow("subscriptionId is required");
    expect(calls).toHaveLength(0);
  });

  test("stateful store mock keeps create, read and delete consistent", async () => {
    const store = new Map<string, string>();
    const { fetch } = mockFetch((call) => {
      const key = new URL(call.url).pathname;
      if (call.method === "PUT") {
        store.set(key, call.body ?? "{}");
        return jsonResponse({ id: key, name: "lb" }, 201);
      }
      if (call.method === "DELETE") {
        return store.delete(key)
          ? new Response(null, { status: 200 })
          : jsonResponse({ message: "not found" }, 404);
      }
      const found = store.get(key);
      return found === undefined
        ? jsonResponse({ message: "not found" }, 404)
        : jsonResponse(JSON.parse(found));
    });
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.createOrUpdateLoadBalancer({
      ...LB_OPTIONS,
      body: { location: "eastus" },
    });
    expect(created.name).toBe("lb");
    expect(await client.getLoadBalancer({ ...LB_OPTIONS })).toEqual({ location: "eastus" });
    await client.deleteLoadBalancer({ ...LB_OPTIONS });
    await expect(client.getLoadBalancer({ ...LB_OPTIONS })).rejects.toThrow("HTTP 404");
    await expect(client.deleteLoadBalancer({ ...LB_OPTIONS })).rejects.toThrow("HTTP 404");
  });
});

describe("chaos: MCP dispatch", () => {
  test("MCP tool retries a 429 and returns the payload text", async () => {
    const probe = { id: "probe1", name: "probe1" };
    const { fetch } = mockFetch((_call, _init, index) =>
      index === 1
        ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" })
        : jsonResponse(probe)
    );
    const tools = createMcpTools(
      new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 })
    );
    const tool = tools.find((entry) => entry.name === "load_balancer_probes_get");
    if (!tool) {
      throw new Error("load_balancer_probes_get tool missing");
    }
    const result = await tool.handler({ ...LB_OPTIONS, probeName: "probe1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(probe));
  });

  test("MCP tool surfaces the exhausted status prefix", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ message: "down" }, 503));
    const server = createMcpServer(
      new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 })
    );
    const result = await server.callTool("load_balancer_probes_list", { ...LB_OPTIONS });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("concurrent MCP calls share one OAuth refresh", async () => {
    const harness = tokenHarness();
    const { fetch } = authFetch();
    const server = createMcpServer(
      new OrchidClient({ fetch, subscriptionId: "subid", auth: harness.auth })
    );
    const results = await Promise.all([
      server.callTool("load_balancer_probes_list", { ...LB_OPTIONS }),
      server.callTool("load_balancer_probes_list", { ...LB_OPTIONS }),
      server.callTool("load_balancer_probes_list", { ...LB_OPTIONS }),
    ]);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(harness.refreshCount()).toBe(1);
  });

  test("MCP rejects an out-of-range nested body without touching the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "rule" }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("inbound_nat_rules_create_or_update", {
      ...LB_OPTIONS,
      inboundNatRuleName: "rule1",
      body: { properties: { frontendPort: 70000 } },
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
