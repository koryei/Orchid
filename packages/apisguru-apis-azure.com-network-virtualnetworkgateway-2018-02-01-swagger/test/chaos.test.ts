import { describe, expect, test } from "bun:test";
import {
  ApiError,
  VirtualNetworkGatewayClient,
  type FetchLike,
  type OperationOutcome,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const GW = "vpngw";
const CONN = "connS2S";
const ARM = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network`;
const GATEWAY_PATH = `${ARM}/virtualNetworkGateways/${GW}`;
const CONNECTION_PATH = `${ARM}/connections/${CONN}`;

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

type Fault = () => Response;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function recorded(input: string | URL | Request, init: RequestInit | undefined): Recorded {
  const url = new URL(input instanceof Request ? input.url : String(input));
  return {
    url: url.toString(),
    method: (init?.method ?? "GET").toUpperCase(),
    headers: new Headers(init?.headers),
    body: typeof init?.body === "string" ? init.body : undefined,
  };
}

function scripted(responses: readonly Fault[]): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const queue = [...responses];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push(recorded(input, init));
    const next = queue.shift();
    if (next === undefined) return json({ value: [] });
    return next();
  };
  return { fetch: fetchImpl, calls };
}

interface StoredResource {
  readonly body: Record<string, unknown>;
  readonly etag: string;
}

function asRecord(text: string | undefined): Record<string, unknown> {
  if (text === undefined) return {};
  const parsed: unknown = JSON.parse(text);
  if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
    return parsed as Record<string, unknown>;
  }
  return { value: parsed };
}

/** Stateful in-memory ARM endpoint with ETag concurrency and injectable faults. */
class StatefulArm {
  readonly calls: Recorded[] = [];
  readonly faults: Fault[] = [];
  private readonly store = new Map<string, StoredResource>();
  private version = 0;

  readonly fetch: FetchLike = async (input, init) => {
    const request = recorded(input, init);
    this.calls.push(request);
    const fault = this.faults.shift();
    if (fault !== undefined) return fault();
    return this.handle(new URL(request.url), request);
  };

  seed(path: string, body: Record<string, unknown>): string {
    this.version += 1;
    const etag = `W/"v${this.version}"`;
    this.store.set(path, { body, etag });
    return etag;
  }

  read(path: string): Record<string, unknown> | undefined {
    return this.store.get(path)?.body;
  }

  private static isCollection(pathname: string): boolean {
    return /\/(connections|localNetworkGateways|virtualNetworkGateways)$/.test(pathname);
  }

  private handle(url: URL, request: Recorded): Response {
    const key = url.pathname;
    if (StatefulArm.isCollection(key)) {
      if (request.method !== "GET") return json({ message: "method not allowed" }, 405);
      const prefix = `${key}/`;
      const value = [...this.store.entries()]
        .filter(([stored]) => stored.startsWith(prefix) && !stored.slice(prefix.length).includes("/"))
        .map(([, stored]) => stored.body);
      return json({ value, nextLink: value.length > 0 ? `${key}?page=2` : undefined });
    }
    const existing = this.store.get(key);
    switch (request.method) {
      case "GET":
        return existing === undefined
          ? json({ message: "not found" }, 404)
          : json(existing.body, 200, { ETag: existing.etag });
      case "PUT": {
        const ifMatch = request.headers.get("If-Match");
        if (ifMatch !== null && existing !== undefined && ifMatch !== existing.etag) {
          return json({ message: "precondition failed" }, 409);
        }
        const body = asRecord(request.body);
        this.version += 1;
        const etag = `W/"v${this.version}"`;
        this.store.set(key, { body, etag });
        return json(body, existing === undefined ? 201 : 200, { ETag: etag });
      }
      case "PATCH": {
        if (existing === undefined) return json({ message: "not found" }, 404);
        const merged = { ...existing.body, ...asRecord(request.body) };
        this.version += 1;
        const etag = `W/"v${this.version}"`;
        this.store.set(key, { body: merged, etag });
        return json(merged, 200, { ETag: etag });
      }
      case "DELETE":
        if (existing === undefined) return json({ message: "not found" }, 404);
        this.store.delete(key);
        return empty(204);
      case "POST":
        return existing === undefined
          ? json({ message: "not found" }, 404)
          : json({ value: existing.body });
      default:
        return json({ message: "unsupported" }, 405);
    }
  }
}

function hangingFetch(onCall?: () => void): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      onCall?.();
      const fail = (): void => {
        const error = new Error("The operation was aborted");
        error.name = "AbortError";
        reject(error);
      };
      const signal = init?.signal;
      if (signal?.aborted === true) {
        fail();
        return;
      }
      signal?.addEventListener("abort", fail, { once: true });
    });
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    const { fetch, calls } = scripted([() => json({ message: "slow down" }, 429, { "Retry-After": "0" })]);
    const client = new VirtualNetworkGatewayClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGateways(SUB, RG)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
    expect(calls.every((call) => call.method === "GET")).toBe(true);
  });

  test("honours a numeric Retry-After delay before retrying", async () => {
    const { fetch } = scripted([() => json({ message: "slow down" }, 429, { "Retry-After": "1" })]);
    const client = new VirtualNetworkGatewayClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = performance.now();
    await client.listGateways(SUB, RG);
    expect(performance.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("falls back to linear backoff when Retry-After is missing", async () => {
    const { fetch, calls } = scripted([
      () => json({ message: "slow down" }, 429),
      () => json({ message: "slow down" }, 429),
    ]);
    const client = new VirtualNetworkGatewayClient({ fetch, baseDelayMs: 20, maxRetries: 2 });
    const started = performance.now();
    await client.listGateways(SUB, RG);
    expect(calls).toHaveLength(3);
    expect(performance.now() - started).toBeGreaterThanOrEqual(50);
  });

  test("surfaces ApiError 429 once the retry budget is exhausted", async () => {
    const { fetch, calls } = scripted([
      () => json({ message: "slow down" }, 429),
      () => json({ message: "slow down" }, 429),
    ]);
    const client = new VirtualNetworkGatewayClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getGateway(SUB, RG, GW).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) expect(error.status).toBe(429);
    expect(calls).toHaveLength(2);
  });

  test("redacts secrets in the 429 error body", async () => {
    const { fetch } = scripted([
      () => json({ message: "throttled", sharedKey: "SuperSecret123", authorization: "Bearer leaky" }, 429),
    ]);
    const client = new VirtualNetworkGatewayClient({ fetch, baseDelayMs: 1, maxRetries: 0 });
    const error = await client.getSharedKey(SUB, RG, CONN).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    const serialized = JSON.stringify(error instanceof ApiError ? error.body : {});
    expect(serialized).not.toContain("SuperSecret123");
    expect(serialized).not.toContain("leaky");
  });
});

describe("chaos: 502/503/504 transient outage retries", () => {
  test("retries a 502 gateway error and recovers", async () => {
    const { fetch, calls } = scripted([() => json({ message: "bad gateway" }, 502)]);
    const client = new VirtualNetworkGatewayClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listGateways(SUB, RG)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries repeated 503 responses up to the budget", async () => {
    const { fetch, calls } = scripted([
      () => json({ message: "unavailable" }, 503),
      () => json({ message: "unavailable" }, 503),
    ]);
    const client = new VirtualNetworkGatewayClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.listConnections(SUB, RG)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(3);
  });

  test("gives up on a persistent 504 and reports the status", async () => {
    const { fetch, calls } = scripted([
      () => json({ message: "timeout" }, 504),
      () => json({ message: "timeout" }, 504),
      () => json({ message: "timeout" }, 504),
    ]);
    const client = new VirtualNetworkGatewayClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.listLocalNetworkGateways(SUB, RG).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) expect(error.status).toBe(504);
    expect(calls).toHaveLength(3);
  });

  test("does not retry non-retryable client errors", async () => {
    const { fetch, calls } = scripted([() => json({ message: "bad request" }, 400)]);
    const client = new VirtualNetworkGatewayClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.listGateways(SUB, RG).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("exhausts the budget on consecutive outages", async () => {
    const { fetch, calls } = scripted([
      () => json({ message: "unavailable" }, 503),
      () => json({ message: "unavailable" }, 503),
      () => json({ message: "unavailable" }, 503),
    ]);
    const client = new VirtualNetworkGatewayClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.listGateways(SUB, RG).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toHaveLength(3);
  });

  test("retries a 503 whose body is not valid JSON", async () => {
    const { fetch, calls } = scripted([
      () => new Response("<html>maintenance</html>", { status: 503, headers: { "Content-Type": "application/json" } }),
    ]);
    const client = new VirtualNetworkGatewayClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listGateways(SUB, RG)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: AbortController timeouts and cancellation", () => {
  test("aborts a hung request after timeoutMs", async () => {
    const client = new VirtualNetworkGatewayClient({
      fetch: hangingFetch(),
      timeoutMs: 10,
      maxRetries: 0,
      baseDelayMs: 1,
    });
    const error = await client.listGateways(SUB, RG).catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) expect(error.name).toBe("AbortError");
  });

  test("retries once after a timeout when the budget allows", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async (input, init) => {
      attempts += 1;
      if (attempts === 1) return hangingFetch()(input, init);
      return json({ value: [] });
    };
    const client = new VirtualNetworkGatewayClient({
      fetch: fetchImpl,
      timeoutMs: 10,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    await expect(client.listGateways(SUB, RG)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("propagates caller aborts without retrying", async () => {
    let attempts = 0;
    const client = new VirtualNetworkGatewayClient({
      fetch: hangingFetch(() => {
        attempts += 1;
      }),
      timeoutMs: 5_000,
      maxRetries: 3,
      baseDelayMs: 1,
    });
    const controller = new AbortController();
    const pending = client.listGateways(SUB, RG, { signal: controller.signal });
    controller.abort();
    const error = await pending.catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) expect(error.name).toBe("AbortError");
    expect(attempts).toBe(1);
  });

  test("rejects immediately when the signal is already aborted", async () => {
    let attempts = 0;
    const client = new VirtualNetworkGatewayClient({
      fetch: hangingFetch(() => {
        attempts += 1;
      }),
    });
    const controller = new AbortController();
    controller.abort();
    await expect(client.listGateways(SUB, RG, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(attempts).toBe(0);
  });
});

describe("chaos: malformed and empty response payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = scripted([
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } }),
    ]);
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 0 });
    await expect(client.listGateways(SUB, RG)).rejects.toThrow("Malformed JSON response");
  });

  test("keeps malformed JSON on an error response as redacted text", async () => {
    const { fetch } = scripted([
      () => new Response("{bad", { status: 500, headers: { "Content-Type": "application/json" } }),
    ]);
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 0 });
    const error = await client.listGateways(SUB, RG).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("{bad");
    }
  });

  test("returns text for non-JSON content types", async () => {
    const { fetch } = scripted([
      () => new Response("<xml/>", { status: 200, headers: { "Content-Type": "application/xml" } }),
    ]);
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 0 });
    await expect(client.supportedVpnDevices(SUB, RG, GW)).resolves.toBe("<xml/>");
  });

  test("handles 204 No Content without a payload", async () => {
    const arm = new StatefulArm();
    arm.seed(GATEWAY_PATH, { name: GW });
    const client = new VirtualNetworkGatewayClient({ fetch: arm.fetch });
    const outcome: OperationOutcome = await client.deleteGateway(SUB, RG, GW);
    expect(outcome.status).toBe(204);
    expect("data" in outcome).toBe(false);
    expect(arm.read(GATEWAY_PATH)).toBeUndefined();
  });

  test("handles an empty 200 body as undefined", async () => {
    const { fetch } = scripted([() => empty(200)]);
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 0 });
    await expect(client.getGateway(SUB, RG, GW)).resolves.toBeUndefined();
  });

  test("keeps Location and Retry-After from a 202 long-running operation", async () => {
    const { fetch } = scripted([
      () =>
        json({ value: [] }, 202, {
          Location: "https://management.azure.com/operations/op-1",
          "Retry-After": "7",
        }),
    ]);
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 0 });
    const outcome = await client.resetGateway(SUB, RG, GW, "10.0.0.1");
    expect(outcome.status).toBe(202);
    expect(outcome.location).toBe("https://management.azure.com/operations/op-1");
    expect(outcome.retryAfter).toBe("7");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent callers share a single token refresh", async () => {
    let refreshes = 0;
    const gate = deferred();
    const seen: string[] = [];
    const client = new VirtualNetworkGatewayClient({
      fetch: async (_input, init) => {
        seen.push(new Headers(init?.headers).get("Authorization") ?? "");
        return json({ value: [] });
      },
      tokenProvider: async () => {
        refreshes += 1;
        await gate.promise;
        return `token-${refreshes}`;
      },
    });
    const pending = [
      client.listGateways(SUB, RG),
      client.listConnections(SUB, RG),
      client.listLocalNetworkGateways(SUB, RG),
      client.getGateway(SUB, RG, GW),
      client.getConnection(SUB, RG, CONN),
    ];
    gate.resolve();
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(seen).toHaveLength(5);
    expect(seen.every((header) => header === "Bearer token-1")).toBe(true);
  });

  test("refreshes again for the next request after the flight completes", async () => {
    let refreshes = 0;
    const client = new VirtualNetworkGatewayClient({
      fetch: async () => json({ value: [] }),
      tokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listGateways(SUB, RG);
    await client.listGateways(SUB, RG);
    expect(refreshes).toBe(2);
  });

  test("does not cache a failed refresh", async () => {
    let refreshes = 0;
    const client = new VirtualNetworkGatewayClient({
      fetch: async () => json({ value: [] }),
      tokenProvider: async () => {
        refreshes += 1;
        if (refreshes === 1) throw new Error("refresh failed");
        return "recovered-token";
      },
      maxRetries: 0,
    });
    await expect(client.listGateways(SUB, RG)).rejects.toThrow("refresh failed");
    await expect(client.listGateways(SUB, RG)).resolves.toEqual({ value: [] });
    expect(refreshes).toBe(2);
  });

  test("does not reuse a stale token across retry attempts", async () => {
    let refreshes = 0;
    const seen: string[] = [];
    const { fetch } = scripted([
      () => json({ message: "unavailable" }, 503),
      () => json({ message: "unavailable" }, 503),
    ]);
    const tracking: FetchLike = async (input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return fetch(input, init);
    };
    const client = new VirtualNetworkGatewayClient({
      fetch: tracking,
      baseDelayMs: 1,
      maxRetries: 2,
      tokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listGateways(SUB, RG);
    expect(refreshes).toBe(3);
    expect(seen).toEqual(["Bearer token-1", "Bearer token-2", "Bearer token-3"]);
  });

  test("omits the Authorization header when no token is configured", async () => {
    const arm = new StatefulArm();
    const client = new VirtualNetworkGatewayClient({ fetch: arm.fetch });
    await client.listGateways(SUB, RG);
    expect(arm.calls[0]?.headers.get("Authorization")).toBeNull();
    expect(arm.calls[0]?.headers.get("Accept")).toBe("application/json");
  });
});

describe("chaos: stateful resource lifecycle", () => {
  test("runs create, read, list, patch and delete against the mock ARM", async () => {
    const arm = new StatefulArm();
    const client = new VirtualNetworkGatewayClient({ fetch: arm.fetch });
    const created = await client.createOrUpdateGateway(SUB, RG, GW, { location: "centralus" });
    expect(created.location).toBe("centralus");
    const fetched = await client.getGateway(SUB, RG, GW);
    expect(fetched.location).toBe("centralus");
    const listed = await client.listGateways(SUB, RG);
    expect(listed.value).toHaveLength(1);
    const patched = await client.updateGatewayTags(SUB, RG, GW, { tags: { env: "chaos" } });
    expect(patched.tags).toEqual({ env: "chaos" });
    const deleted = await client.deleteGateway(SUB, RG, GW);
    expect(deleted.status).toBe(204);
    const missing = await client.getGateway(SUB, RG, GW).catch((caught: unknown) => caught);
    expect(missing instanceof ApiError).toBe(true);
    if (missing instanceof ApiError) expect(missing.status).toBe(404);
  });

  test("round-trips a connection shared key", async () => {
    const arm = new StatefulArm();
    const client = new VirtualNetworkGatewayClient({ fetch: arm.fetch });
    await client.setSharedKey(SUB, RG, CONN, { value: "AzureAbc123" });
    await expect(client.getSharedKey(SUB, RG, CONN)).resolves.toEqual({ value: "AzureAbc123" });
    expect(arm.read(`${CONNECTION_PATH}/sharedkey`)).toEqual({ value: "AzureAbc123" });
  });

  test("rejects a stale ETag write with 409 and leaves state unchanged", async () => {
    const arm = new StatefulArm();
    const client = new VirtualNetworkGatewayClient({ fetch: arm.fetch });
    await client.createOrUpdateGateway(SUB, RG, GW, { location: "centralus" });
    const url = client.buildUrl(GATEWAY_PATH);
    const current = await arm.fetch(url, { method: "GET" });
    expect(current.headers.get("ETag")).not.toBeNull();
    const conflict = await arm.fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "If-Match": 'W/"stale"' },
      body: JSON.stringify({ location: "westus" }),
    });
    expect(conflict.status).toBe(409);
    await expect(client.getGateway(SUB, RG, GW)).resolves.toEqual({ location: "centralus" });
  });

  test("paginates list results through nextLink", async () => {
    const arm = new StatefulArm();
    arm.seed(GATEWAY_PATH, { name: GW });
    const client = new VirtualNetworkGatewayClient({ fetch: arm.fetch });
    const page = await client.listGateways(SUB, RG);
    expect(page.value).toHaveLength(1);
    expect(page.nextLink).toContain("page=2");
  });

  test("keeps concurrent writes consistent", async () => {
    const arm = new StatefulArm();
    const client = new VirtualNetworkGatewayClient({ fetch: arm.fetch });
    await Promise.all([
      client.createOrUpdateConnection(SUB, RG, CONN, { location: "eastus" }),
      client.createOrUpdateConnection(SUB, RG, CONN, { location: "westus" }),
      client.createOrUpdateLocalNetworkGateway(SUB, RG, "lng1", { location: "northeurope" }),
    ]);
    const connection = await client.getConnection(SUB, RG, CONN);
    expect(["eastus", "westus"]).toContain(connection.location ?? "");
    await expect(client.getLocalNetworkGateway(SUB, RG, "lng1")).resolves.toEqual({ location: "northeurope" });
    expect(arm.calls).toHaveLength(5);
  });
});

describe("chaos: MCP server under fault injection", () => {
  test("executes a stateful create then get through MCP tools", async () => {
    const arm = new StatefulArm();
    const server = createMcpServer(new VirtualNetworkGatewayClient({ fetch: arm.fetch }));
    const created = await server.callTool("virtual_network_gateways_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: GW,
      body: { location: "centralus" },
    });
    expect(created.isError).toBeUndefined();
    const fetched = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: GW,
    });
    expect(fetched.isError).toBeUndefined();
    expect(fetched.content[0]?.text).toBe('{"location":"centralus"}');
  });

  test("retries a 503 and returns the recovered payload", async () => {
    const arm = new StatefulArm();
    arm.seed(GATEWAY_PATH, { name: GW });
    arm.faults.push(() => json({ message: "unavailable" }, 503));
    const server = createMcpServer(
      new VirtualNetworkGatewayClient({ fetch: arm.fetch, baseDelayMs: 1, maxRetries: 2 })
    );
    const result = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: GW,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${GW}"}`);
    expect(arm.calls).toHaveLength(2);
  });

  test("rejects invalid input before any HTTP dispatch", async () => {
    const arm = new StatefulArm();
    const server = createMcpServer(new VirtualNetworkGatewayClient({ fetch: arm.fetch }));
    const result = await server.callTool("virtual_network_gateways_get", { subscriptionId: "" });
    expect(result.isError).toBe(true);
    expect(arm.calls).toHaveLength(0);
  });

  test("reports unknown tools and 504 exhaustion as MCP errors", async () => {
    const arm = new StatefulArm();
    arm.faults.push(
      () => json({ message: "timeout" }, 504),
      () => json({ message: "timeout" }, 504)
    );
    const server = createMcpServer(
      new VirtualNetworkGatewayClient({ fetch: arm.fetch, baseDelayMs: 1, maxRetries: 1 })
    );
    const unknown = await server.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    const failed = await server.callTool("virtual_network_gateways_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text.startsWith("504:")).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });
});
