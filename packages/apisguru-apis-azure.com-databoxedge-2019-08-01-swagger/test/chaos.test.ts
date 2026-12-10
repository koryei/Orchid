import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "rg-chaos";
const DEVICE = "chaosdevice";
const DEVICES = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices`;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function recordFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

type Fault = () => Response | Error | undefined;

interface StatefulServer {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
  readonly resources: Map<string, unknown>;
}

/**
 * Stateful in-memory ARM mock: PUT stores a resource by pathname, GET reads it
 * (or lists children of a collection), DELETE removes it, and a per-call fault
 * script can inject rate limits, outages or malformed payloads.
 */
function createStatefulServer(faults: Fault[] = []): StatefulServer {
  const resources = new Map<string, unknown>();
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = init?.method ?? "GET";
    calls.push({
      url,
      method,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const fault = faults[calls.length - 1];
    if (fault !== undefined) {
      const outcome = fault();
      if (outcome instanceof Error) {
        throw outcome;
      }
      if (outcome !== undefined) {
        return outcome;
      }
    }
    const key = url.pathname;
    if (method === "GET") {
      if (resources.has(key)) {
        return json(resources.get(key) ?? null);
      }
      const children: unknown[] = [];
      for (const [path, value] of resources) {
        if (path.startsWith(`${key}/`)) {
          children.push(value);
        }
      }
      if (children.length > 0) {
        return json({ value: children });
      }
      return json({ error: { code: "NotFound" } }, 404);
    }
    if (method === "DELETE") {
      if (!resources.has(key)) {
        return json({ error: { code: "NotFound" } }, 404);
      }
      resources.delete(key);
      return new Response(null, { status: 204 });
    }
    const parsed: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    resources.set(key, parsed);
    return json(parsed);
  };
  return { fetch: fetchImpl, calls, resources };
}

function chaosClient(fetch: FetchLike, overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    fetch,
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: GROUP,
    baseDelayMs: 1,
    maxDelayMs: 20,
    ...overrides,
  });
}

function hangingFetch(onAbort: () => Error): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(onAbort()));
    });
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 Retry-After is honoured before the retry", async () => {
    const { fetch, calls } = recordFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0.05" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxDelayMs: 1_000 });
    const started = performance.now();
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(performance.now() - started).toBeGreaterThanOrEqual(40);
    expect(calls).toHaveLength(2);
  });

  test("429 Retry-After is capped by maxDelayMs", async () => {
    const { fetch, calls } = recordFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "30" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxDelayMs: 20 });
    const started = performance.now();
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(calls).toHaveLength(2);
  });

  test("429 surfaces an ApiError when retries are exhausted", async () => {
    const { fetch, calls } = recordFetch(() => json({ error: { code: "TooManyRequests" } }, 429));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
    expect(calls).toHaveLength(3);
  });

  test("502 gateway failure is retried and then succeeds", async () => {
    const { fetch, calls } = recordFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "BadGateway" } }, 502) : json({ value: [] })
    );
    await expect(chaosClient(fetch).operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("503 service unavailable is retried and then succeeds", async () => {
    const { fetch, calls } = recordFetch((_url, _init, call) =>
      call < 3 ? json({ error: { code: "Unavailable" } }, 503) : json({ value: [] })
    );
    await expect(chaosClient(fetch).operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(3);
  });

  test("504 gateway timeout is retried and then succeeds", async () => {
    const { fetch, calls } = recordFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "GatewayTimeout" } }, 504) : json({ value: [] })
    );
    await expect(chaosClient(fetch).operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("500 internal errors are not retried", async () => {
    const { fetch, calls } = recordFetch(() => json({ error: { code: "Internal" } }, 500));
    await expect(chaosClient(fetch).operationsList()).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("network failures are retried until success", async () => {
    let attempt = 0;
    const { fetch, calls } = recordFetch(() => {
      attempt += 1;
      if (attempt < 3) {
        throw new Error("ECONNRESET");
      }
      return json({ value: [] });
    });
    await expect(chaosClient(fetch).operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(3);
  });

  test("network failures surface the original error once retries run out", async () => {
    const { fetch, calls } = recordFetch(() => {
      throw new Error("ENOTFOUND");
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).rejects.toThrow("ENOTFOUND");
    expect(calls).toHaveLength(3);
  });

  test("exponential backoff grows and is capped by maxDelayMs", async () => {
    const { fetch } = recordFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 10, maxDelayMs: 15, maxRetries: 3 });
    const started = performance.now();
    await expect(client.operationsList()).rejects.toThrow("HTTP 503");
    const elapsed = performance.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(35);
    expect(elapsed).toBeLessThan(500);
  });
});

describe("chaos: aborts, timeouts and malformed payloads", () => {
  test("per-attempt timeout aborts a hanging request", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (input, init) => {
      attempts += 1;
      return hangingFetch(() => new DOMException("timed out", "AbortError"))(input, init);
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof DOMException).toBe(true);
    expect(attempts).toBe(1);
  });

  test("timeouts are retried while attempts remain", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (input, init) => {
      attempts += 1;
      return hangingFetch(() => new DOMException("timed out", "AbortError"))(input, init);
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.operationsList()).rejects.toThrow("timed out");
    expect(attempts).toBe(2);
  });

  test("caller aborts are never retried", async () => {
    const controller = new AbortController();
    let attempts = 0;
    const fetchImpl: FetchLike = (input, init) => {
      attempts += 1;
      setTimeout(() => controller.abort(), 2);
      return hangingFetch(() => new Error("caller aborted"))(input, init);
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 1_000, maxRetries: 5 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("caller aborted");
    expect(attempts).toBe(1);
  });

  test("malformed JSON on a successful response raises an ApiError", async () => {
    const { fetch } = recordFetch(() => new Response("{broken", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{broken");
    }
  });

  test("malformed JSON on an error response is preserved as text", async () => {
    const { fetch } = recordFetch(() => new Response("<html>bad gateway</html>", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 responses resolve to undefined", async () => {
    const { fetch } = recordFetch(() => new Response(null, { status: 204 }));
    await expect(chaosClient(fetch).devicesDelete({ deviceName: DEVICE })).resolves.toBeUndefined();
  });

  test("empty 202 responses resolve to undefined", async () => {
    const { fetch } = recordFetch(() => new Response(null, { status: 202 }));
    await expect(
      chaosClient(fetch).containersRefresh({
        deviceName: DEVICE,
        storageAccountName: "storage1",
        containerName: "container1",
      })
    ).resolves.toBeUndefined();
  });

  test("CRLF sequences in the bearer token are rejected", async () => {
    const { fetch } = recordFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, bearerToken: "token\r\nX-Injected: 1" });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("path traversal segments in path parameters stay URI encoded", async () => {
    const { fetch, calls } = recordFetch(() => json({ name: "x", location: "westus" }));
    await chaosClient(fetch).devicesGet({ deviceName: "../../admin" });
    expect(calls[0]?.url.pathname).toBe(`${DEVICES}/..%2F..%2Fadmin`);
    expect(calls[0]?.url.pathname.endsWith("/admin")).toBe(false);
  });

  test("__proto__ keys in responses do not pollute Object.prototype", async () => {
    const { fetch } = recordFetch(
      () => new Response('{"__proto__":{"polluted":true},"name":"device"}', { status: 200 })
    );
    const result = await chaosClient(fetch).devicesGet({ deviceName: DEVICE });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(result, "__proto__")).toBe(true);
  });
});

describe("chaos: stateful mock HTTP server", () => {
  test("PUT then GET returns the stored resource", async () => {
    const server = createStatefulServer();
    const client = chaosClient(server.fetch);
    const created = await client.devicesCreateOrUpdate({
      deviceName: DEVICE,
      body: { location: "westus", tags: { env: "chaos" } },
    });
    expect(created).toEqual({ location: "westus", tags: { env: "chaos" } });
    const fetched = await client.devicesGet({ deviceName: DEVICE });
    expect(fetched).toEqual({ location: "westus", tags: { env: "chaos" } });
    expect(server.calls.map((entry) => entry.method)).toEqual(["PUT", "GET"]);
  });

  test("DELETE removes the resource and the next GET is 404", async () => {
    const server = createStatefulServer();
    const client = chaosClient(server.fetch);
    await client.sharesCreateOrUpdate({
      deviceName: DEVICE,
      name: "share1",
      body: { properties: { accessProtocol: "SMB", monitoringStatus: "Enabled", shareStatus: "OK" } },
    });
    await expect(client.sharesDelete({ deviceName: DEVICE, name: "share1" })).resolves.toBeUndefined();
    const error = await client.sharesGet({ deviceName: DEVICE, name: "share1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("DELETE of a missing resource surfaces 404", async () => {
    const server = createStatefulServer();
    const error = await chaosClient(server.fetch)
      .usersDelete({ deviceName: DEVICE, name: "ghost" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("collection GET lists every child resource created on the device", async () => {
    const server = createStatefulServer();
    const client = chaosClient(server.fetch);
    await client.bandwidthSchedulesCreateOrUpdate({
      deviceName: DEVICE,
      name: "day",
      body: { properties: { days: ["Monday"], rateInMbps: 10, start: "01:00", stop: "02:00" } },
    });
    await client.bandwidthSchedulesCreateOrUpdate({
      deviceName: DEVICE,
      name: "night",
      body: { properties: { days: ["Tuesday"], rateInMbps: 20, start: "03:00", stop: "04:00" } },
    });
    const list = await client.bandwidthSchedulesListByDataBoxEdgeDevice({ deviceName: DEVICE });
    expect(list.value).toHaveLength(2);
  });

  test("concurrent reads observe the same state without corruption", async () => {
    const server = createStatefulServer();
    const client = chaosClient(server.fetch);
    await client.devicesCreateOrUpdate({ deviceName: DEVICE, body: { location: "eastus" } });
    const results = await Promise.all(Array.from({ length: 8 }, () => client.devicesGet({ deviceName: DEVICE })));
    for (const result of results) {
      expect(result).toEqual({ location: "eastus" });
    }
    expect(server.calls).toHaveLength(9);
  });

  test("fault injection interleaves outages with stateful writes", async () => {
    const server = createStatefulServer([
      () => json({ error: { code: "Unavailable" } }, 503),
      () => json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }),
    ]);
    const client = chaosClient(server.fetch);
    await expect(
      client.devicesCreateOrUpdate({ deviceName: DEVICE, body: { location: "westus" } })
    ).resolves.toEqual({ location: "westus" });
    await expect(client.devicesGet({ deviceName: DEVICE })).resolves.toEqual({ location: "westus" });
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent 401 responses share a single-flight token refresh", async () => {
    let providerCalls = 0;
    let valid = false;
    const tokenProvider = async (): Promise<string> => {
      providerCalls += 1;
      await delay(5);
      valid = true;
      return "fresh-token";
    };
    const { fetch } = recordFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (!valid || auth !== "Bearer fresh-token") {
        return json({ error: { code: "ExpiredToken" } }, 401);
      }
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch, bearerToken: "stale-token", tokenProvider, baseDelayMs: 1 });
    const results = await Promise.all(Array.from({ length: 6 }, () => client.operationsList()));
    for (const result of results) {
      expect(result).toEqual({ value: [] });
    }
    expect(providerCalls).toBe(1);
    expect(client.refreshCount).toBe(1);
  });

  test("a valid token is reused without another refresh", async () => {
    let providerCalls = 0;
    let valid = false;
    const tokenProvider = async (): Promise<string> => {
      providerCalls += 1;
      return "fresh-token";
    };
    const { fetch } = recordFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer fresh-token") {
        valid = true;
        return json({ value: [] });
      }
      return json({ error: { code: "ExpiredToken" } }, 401);
    });
    const client = new OrchidClient({ fetch, bearerToken: "stale-token", tokenProvider, baseDelayMs: 1 });
    await client.operationsList();
    expect(valid).toBe(true);
    await client.operationsList();
    expect(providerCalls).toBe(1);
    expect(client.refreshCount).toBe(1);
  });

  test("a failed refresh clears the in-flight promise so the next attempt refreshes again", async () => {
    let providerCalls = 0;
    let valid = false;
    const tokenProvider = async (): Promise<string> => {
      providerCalls += 1;
      if (providerCalls === 1) {
        throw new Error("refresh rejected");
      }
      valid = true;
      return "fresh-token";
    };
    const { fetch } = recordFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (!valid || auth !== "Bearer fresh-token") {
        return json({ error: { code: "ExpiredToken" } }, 401);
      }
      return json({ value: [] });
    });
    const client = new OrchidClient({
      fetch,
      bearerToken: "stale-token",
      tokenProvider,
      baseDelayMs: 1,
      maxRetries: 3,
    });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(providerCalls).toBe(2);
  });

  test("401 without a token provider surfaces ApiError immediately", async () => {
    const { fetch, calls } = recordFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(calls).toHaveLength(1);
  });

  test("401 does not refresh when retries are disabled", async () => {
    let providerCalls = 0;
    const tokenProvider = async (): Promise<string> => {
      providerCalls += 1;
      return "fresh-token";
    };
    const { fetch } = recordFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, tokenProvider, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(providerCalls).toBe(0);
    expect(client.refreshCount).toBe(0);
  });

  test("refreshed token is attached to the retried request", async () => {
    let valid = false;
    const tokenProvider = async (): Promise<string> => {
      valid = true;
      return "fresh-token";
    };
    const { fetch, calls } = recordFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (!valid || auth !== "Bearer fresh-token") {
        return json({ error: { code: "ExpiredToken" } }, 401);
      }
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch, bearerToken: "stale-token", tokenProvider, baseDelayMs: 1 });
    await client.operationsList();
    expect(calls).toHaveLength(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer stale-token");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool maps an exhausted 503 into an error result", async () => {
    const { fetch } = recordFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP tool round-trips through the stateful mock server", async () => {
    const server = createStatefulServer();
    const tools = createMcpTools(chaosClient(server.fetch));
    const create = tools.find((entry) => entry.name === "devices_create_or_update");
    const get = tools.find((entry) => entry.name === "devices_get");
    if (create === undefined || get === undefined) {
      throw new Error("device tools missing");
    }
    const created = await create.handler({ deviceName: DEVICE, body: { location: "westus" } });
    expect(created.isError).toBeUndefined();
    const fetched = await get.handler({ deviceName: DEVICE });
    expect(JSON.parse(fetched.content[0]?.text ?? "{}")).toEqual({ location: "westus" });
  });

  test("MCP mutating tool reports an empty 204 completion envelope", async () => {
    const { fetch } = recordFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(chaosClient(fetch));
    const result = await server.callTool("triggers_delete", { deviceName: DEVICE, name: "trigger1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true, name: "trigger1" });
  });

  test("MCP tool rejects malformed input before dispatching", async () => {
    const { fetch, calls } = recordFetch(() => json({ value: [] }));
    const server = createMcpServer(chaosClient(fetch));
    const result = await server.callTool("devices_get", { deviceName: 42 });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("MCP tool handles a malformed JSON success payload as an error result", async () => {
    const { fetch } = recordFetch(() => new Response("{broken", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("200: Malformed JSON response");
  });
});
