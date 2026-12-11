import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, retryAfterMs, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const GATEWAY = "vpngw";
const CONNECTION = "connS2S";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Handler = (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>;

function recordingFetch(handler: Handler): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

function hangingFetch(counter: { calls: number }): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      counter.calls += 1;
      const signal = init?.signal;
      if (signal?.aborted) {
        reject(abortError());
        return;
      }
      signal?.addEventListener("abort", () => reject(abortError()), { once: true });
    });
}

function okFetch(): FetchLike {
  return async () => json({ value: [] });
}

function tick(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe("chaos: Retry-After parsing", () => {
  test("parses delta-seconds and HTTP-date hints", () => {
    expect(retryAfterMs("7")).toBe(7000);
    expect(retryAfterMs("0")).toBe(0);
    expect(retryAfterMs(" 2.5 ")).toBe(2500);
    const now = Date.now();
    const at = Math.round((now + 5000) / 1000) * 1000;
    const parsed = retryAfterMs(new Date(at).toUTCString(), now);
    expect(parsed).toBeGreaterThan(3000);
    expect(parsed).toBeLessThan(6000);
  });

  test("rejects garbage hints so the client falls back to backoff", () => {
    expect(retryAfterMs(null)).toBe(0);
    expect(retryAfterMs("")).toBe(0);
    expect(retryAfterMs("soon")).toBe(0);
    expect(retryAfterMs("-5")).toBe(0);
    expect(retryAfterMs("NaN")).toBe(0);
    const past = new Date(Date.now() - 60_000).toUTCString();
    expect(retryAfterMs(past)).toBe(0);
  });
});

describe("chaos: rate limits and transient outages", () => {
  test("honours a Retry-After hint clamped to maxRetryAfterMs", async () => {
    const { fetch, calls } = recordingFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "120" }) : json({ value: [] })
    );
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 500,
      maxRetries: 1,
      maxRetryAfterMs: 10,
      subscriptionId: SUB,
    });
    const started = Date.now();
    await expect(client.listConnections({ resourceGroupName: RG })).resolves.toEqual({ value: [] });
    const elapsed = Date.now() - started;
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(5);
    expect(elapsed).toBeLessThan(500);
  });

  test("a zero Retry-After falls back to exponential backoff", async () => {
    const { fetch, calls } = recordingFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 40, maxRetries: 1, subscriptionId: SUB });
    const started = Date.now();
    await client.listConnections({ resourceGroupName: RG });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(30);
  });

  test("exponential backoff grows on every attempt", async () => {
    const { fetch, calls } = recordingFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 20, maxRetries: 2, subscriptionId: SUB });
    const started = Date.now();
    await client.listConnections({ resourceGroupName: RG }).catch((error: unknown) => error);
    expect(calls).toHaveLength(3);
    expect(Date.now() - started).toBeGreaterThanOrEqual(50);
  });

  test("exhausted 429 retries surface an ApiError with the rate-limit payload", async () => {
    const { fetch, calls } = recordingFetch(() => json({ error: { code: "TooManyRequests" } }, 429));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUB });
    const error = await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(calls).toHaveLength(3);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
  });

  test("retries a 502 gateway blip and then succeeds", async () => {
    const { fetch, calls } = recordingFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "BadGateway" } }, 502) : json({ name: GATEWAY, properties: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    await expect(
      client.getVirtualNetworkGateway({ resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY })
    ).resolves.toEqual({ name: GATEWAY, properties: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries two 503 outages before recovering", async () => {
    const { fetch, calls } = recordingFetch((_url, _init, call) =>
      call < 3 ? new Response(null, { status: 503 }) : json({ value: [{ name: GATEWAY }] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUB });
    const result = await client.listVirtualNetworkGateways({ resourceGroupName: RG });
    expect(result.value?.[0]?.name).toBe(GATEWAY);
    expect(calls).toHaveLength(3);
  });

  test("exhausted 504 retries keep the status on the ApiError", async () => {
    const { fetch, calls } = recordingFetch(() => json({ error: { code: "GatewayTimeout" } }, 504));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await client.listLocalNetworkGateways({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(calls).toHaveLength(2);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
  });

  test("does not retry a 500 server fault", async () => {
    const { fetch, calls } = recordingFetch(() => json({ error: { code: "InternalError" } }, 500));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3, subscriptionId: SUB });
    const error = await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(calls).toHaveLength(1);
    expect(error instanceof ApiError).toBe(true);
  });

  test("does not retry a 400 bad request", async () => {
    const { fetch, calls } = recordingFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3, subscriptionId: SUB });
    await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hung request through the per-attempt timeout", async () => {
    const counter = { calls: 0 };
    const client = new OrchidClient({
      fetch: hangingFetch(counter),
      timeoutMs: 20,
      maxRetries: 0,
      subscriptionId: SUB,
    });
    const error = await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(counter.calls).toBe(1);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("timed out after 20ms");
    }
  });

  test("retries a timeout and then reports it", async () => {
    const counter = { calls: 0 };
    const client = new OrchidClient({
      fetch: hangingFetch(counter),
      timeoutMs: 10,
      maxRetries: 1,
      baseDelayMs: 1,
      subscriptionId: SUB,
    });
    const error = await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(counter.calls).toBe(2);
    expect(error instanceof Error).toBe(true);
  });

  test("a caller abort is never retried", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        calls += 1;
        init?.signal?.addEventListener("abort", () => reject(abortError()), { once: true });
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 3, baseDelayMs: 1, subscriptionId: SUB });
    const error = await client
      .listConnections({ resourceGroupName: RG }, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(calls).toBe(1);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("an already aborted signal short-circuits before any request", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = recordingFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 2, subscriptionId: SUB });
    const error = await client
      .listConnections({ resourceGroupName: RG }, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(calls).toHaveLength(0);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("aborted before dispatch");
    }
  });

  test("an abort raised between retries stops the retry loop", async () => {
    const controller = new AbortController();
    const { fetch, calls } = recordingFetch(() => {
      controller.abort();
      return json({ error: { code: "Unavailable" } }, 503);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3, subscriptionId: SUB });
    const error = await client
      .listConnections({ resourceGroupName: RG }, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(calls).toHaveLength(1);
    expect(error instanceof Error).toBe(true);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = recordingFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, subscriptionId: SUB });
    const error = await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("rejects a truncated JSON stream that closes cleanly", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"value":[{"name":'));
        controller.close();
      },
    });
    const { fetch } = recordingFetch(() => new Response(stream, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, subscriptionId: SUB });
    const error = await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("surfaces an errored ReadableStream as a network failure", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"value":'));
        controller.error(new Error("stream truncated"));
      },
    });
    const { fetch } = recordingFetch(() => new Response(stream, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, subscriptionId: SUB });
    const error = await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("stream truncated");
    }
  });

  test("empty 204 responses decode to undefined", async () => {
    const { fetch } = recordingFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.getConnection({ resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONNECTION })
    ).resolves.toBeUndefined();
    await expect(
      client.deleteConnection({ resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONNECTION })
    ).resolves.toBeUndefined();
  });

  test("whitespace-only bodies decode to undefined", async () => {
    const { fetch } = recordingFetch(() => new Response("  \n\t ", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.getLearnedRoutes({ resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY })
    ).resolves.toBeUndefined();
  });

  test("text routes keep an empty body as undefined", async () => {
    const { fetch } = recordingFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.supportedVpnDevices({ resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY })
    ).resolves.toBeUndefined();
  });

  test("a malformed error body is preserved as text on the ApiError", async () => {
    const { fetch } = recordingFetch(() => new Response("{bad-json", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, subscriptionId: SUB });
    const error = await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("{bad-json");
    }
  });

  test("rejects a response that advertises an oversized body", async () => {
    const { fetch } = recordingFetch(
      () => new Response("{}", { status: 200, headers: { "Content-Length": "999999999" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0, subscriptionId: SUB });
    const error = await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("maximum size");
    }
  });
});

describe("chaos: network faults and secret hygiene", () => {
  test("retries a transient network failure and then succeeds", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls < 3) throw new TypeError("fetch failed");
      return json({ value: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUB });
    await expect(client.listConnections({ resourceGroupName: RG })).resolves.toEqual({ value: [] });
    expect(calls).toBe(3);
  });

  test("surfaces the network failure once retries are exhausted", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      throw new TypeError("fetch failed");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(calls).toBe(2);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("fetch failed");
    }
  });

  test("redacts a bearer token embedded in a transport error", async () => {
    const token = "eyJhbGciOiJSUzI1NiJ9.leaky-signature";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${token}`);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      maxRetries: 0,
      subscriptionId: SUB,
      getAccessToken: async () => token,
    });
    const error = await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(error.message).toContain("[REDACTED]");
    }
  });
});

describe("chaos: OAuth refresh races", () => {
  test("shares a single in-flight refresh across 20 concurrent calls", async () => {
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: okFetch(),
      subscriptionId: SUB,
      getAccessToken: async () => {
        refreshes += 1;
        await tick();
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(
      Array.from({ length: 20 }, () => client.listConnections({ resourceGroupName: RG }))
    );
    expect(results).toHaveLength(20);
    expect(refreshes).toBe(1);
  });

  test("a failed refresh releases the mutex for the next caller", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      fetch: okFetch(),
      maxRetries: 0,
      subscriptionId: SUB,
      getAccessToken: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("token endpoint down");
        return "token-2";
      },
    });
    await expect(client.listConnections({ resourceGroupName: RG })).rejects.toThrow("token endpoint down");
    await expect(client.listConnections({ resourceGroupName: RG })).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("a refresh that resolves after a 401 never repopulates the cache", async () => {
    let refreshes = 0;
    const gates: ((token: string) => void)[] = [];
    const seen: string[] = [];
    const { fetch } = recordingFetch((_url, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return json({ value: [] });
    });
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      getAccessToken: () => {
        refreshes += 1;
        return new Promise<string>((resolve) => {
          gates.push(resolve);
        });
      },
    });
    const first = client.listConnections({ resourceGroupName: RG });
    await tick();
    expect(gates).toHaveLength(1);
    client.invalidateAccessToken();
    gates[0]?.("token-1");
    await first;
    const second = client.listConnections({ resourceGroupName: RG });
    await tick();
    expect(gates).toHaveLength(2);
    gates[1]?.("token-2");
    await second;
    expect(refreshes).toBe(2);
    expect(seen).toEqual(["Bearer token-1", "Bearer token-2"]);
  });

  test("a 401 during concurrent calls invalidates the token for later calls", async () => {
    let refreshes = 0;
    const seen: string[] = [];
    const { fetch } = recordingFetch((_url, init, call) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return call === 1 ? json({ error: { code: "Unauthorized" } }, 401) : json({ value: [] });
    });
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      subscriptionId: SUB,
      getAccessToken: async () => {
        refreshes += 1;
        await tick();
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err),
      client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err),
    ]);
    expect(refreshes).toBe(1);
    expect(seen).toEqual(["Bearer token-1", "Bearer token-1"]);
    await client.listConnections({ resourceGroupName: RG });
    expect(refreshes).toBe(2);
    expect(seen[2]).toBe("Bearer token-2");
  });
});

interface StoredGateway {
  name: string;
  properties: { vpnType: string };
}

class GatewayStore {
  private readonly gateways = new Map<string, StoredGateway>();
  calls = 0;

  readonly fetch: FetchLike = async (input, init) => {
    this.calls += 1;
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const name = url.pathname.split("/").pop() ?? "";
    if (method === "PUT") {
      const body = JSON.parse(String(init?.body)) as { properties: { vpnType: string } };
      const stored: StoredGateway = { name, properties: body.properties };
      this.gateways.set(name, stored);
      return json(stored, 201);
    }
    if (method === "GET") {
      const stored = this.gateways.get(name);
      return stored ? json(stored) : json({ error: { code: "NotFound" } }, 404);
    }
    if (method === "DELETE") {
      this.gateways.delete(name);
      return new Response(null, { status: 200 });
    }
    return json({ error: { code: "MethodNotAllowed" } }, 405);
  };
}

describe("chaos: stateful mock server", () => {
  test("create, read, delete and 404 follow the stored state", async () => {
    const store = new GatewayStore();
    const client = new OrchidClient({ fetch: store.fetch, maxRetries: 0, subscriptionId: SUB });
    const params = { resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY };
    const created = await client.createOrUpdateVirtualNetworkGateway(params, { properties: { vpnType: "RouteBased" } });
    expect(created).toEqual({ name: GATEWAY, properties: { vpnType: "RouteBased" } });
    const read = await client.getVirtualNetworkGateway(params);
    expect(read).toEqual({ name: GATEWAY, properties: { vpnType: "RouteBased" } });
    await expect(client.deleteVirtualNetworkGateway(params)).resolves.toBeUndefined();
    const error = await client.getVirtualNetworkGateway(params).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(store.calls).toBe(4);
  });

  test("preserves nextLink pagination cursors between pages", async () => {
    const { fetch, calls } = recordingFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ name: "gw-a" }], nextLink: "https://management.azure.com/next?page=2" })
        : json({ value: [{ name: "gw-b" }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const first = await client.listVirtualNetworkGateways({ resourceGroupName: RG });
    expect(first.nextLink).toBe("https://management.azure.com/next?page=2");
    const second = await client.listVirtualNetworkGateways({ resourceGroupName: RG });
    expect(second.value?.[0]?.name).toBe("gw-b");
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: MCP tool dispatch", () => {
  test("recovers from a 429 inside a tool handler", async () => {
    const { fetch } = recordingFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ name: GATEWAY })
    );
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB }));
    const result = await server.callTool("virtual_network_gateways_get", {
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: GATEWAY }));
  });

  test("reports a timeout as an MCP error result", async () => {
    const counter = { calls: 0 };
    const server = createMcpServer(
      new OrchidClient({ fetch: hangingFetch(counter), timeoutMs: 10, maxRetries: 0, subscriptionId: SUB })
    );
    const result = await server.callTool("virtual_network_gateways_get", {
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("prefixes the status on an exhausted 503", async () => {
    const { fetch } = recordingFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0, subscriptionId: SUB }));
    const result = await server.callTool("local_network_gateways_list", { resourceGroupName: RG });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("rejects invalid tool input before any request", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("virtual_network_gateways_get", { resourceGroupName: RG });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
