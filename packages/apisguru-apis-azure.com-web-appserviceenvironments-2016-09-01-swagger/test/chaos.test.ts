import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  ENVIRONMENT,
  ENVIRONMENT_LIST,
  ENVIRONMENT_NAME,
  RESOURCE_GROUP,
  SUB_ID,
  WORKER_POOL,
  WORKER_POOL_LIST,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type ChaosHandler = (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP server: remembers every request, tracks per-path call
 * counts and simulates rate limits, transient outages, hangs and malformed
 * payloads while exposing the live state to assertions.
 */
class ChaosServer {
  readonly calls: Recorded[] = [];
  readonly perPath = new Map<string, number>();
  private readonly handler: ChaosHandler;
  readonly fetch: FetchLike;

  constructor(handler: ChaosHandler) {
    this.handler = handler;
    this.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const path = url.pathname;
      this.calls.push({
        url,
        method: init?.method ?? "GET",
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? init.body : undefined,
      });
      this.perPath.set(path, (this.perPath.get(path) ?? 0) + 1);
      return this.handler(url, init, this.calls.length);
    };
  }

  hits(path: string): number {
    return this.perPath.get(path) ?? 0;
  }

  get attempts(): number {
    return this.calls.length;
  }
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A response that hangs until the request signal aborts, then rejects. */
function hanging(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      return;
    }
    if (signal.aborted) {
      reject(signal.reason ?? new Error("aborted"));
      return;
    }
    signal.addEventListener(
      "abort",
      () => {
        reject(signal.reason ?? new Error("aborted"));
      },
      { once: true }
    );
  });
}

const ENV_PARAMS = { resourceGroupName: RESOURCE_GROUP, name: ENVIRONMENT_NAME } as const;
const POOL_PARAMS = { ...ENV_PARAMS, workerPoolName: WORKER_POOL } as const;

describe("chaos: 429 rate limiting", () => {
  test("honours a numeric Retry-After before the retry (higher than base delay)", async () => {
    const server = new ChaosServer((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0.05" }) : json(ENVIRONMENT)
    );
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    await expect(client.getEnvironment(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
    expect(server.attempts).toBe(2);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    const server = new ChaosServer(() => json({ code: "TooManyRequests" }, 429));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 5, maxRetries: 2 });
    const error = await client.listEnvironments().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.attempts).toBe(3);
  });

  test("surfaces the 429 ApiError with the parsed body once retries are exhausted", async () => {
    const server = new ChaosServer(() => json({ code: "TooManyRequests", message: "slow down" }, 429));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWorkerPool(POOL_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "slow down" });
    }
    expect(server.attempts).toBe(2);
  });

  test("a Retry-After HTTP-date does not produce a NaN delay", async () => {
    const pastDate = new Date(Date.now() - 60_000).toUTCString();
    const server = new ChaosServer((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": pastDate }) : json(ENVIRONMENT)
    );
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getEnvironment(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.attempts).toBe(2);
  });

  test("rate limits are isolated per path so one throttled endpoint does not poison another", async () => {
    const server = new ChaosServer((url, _init, call) =>
      url.pathname.endsWith("/workerPools") && call <= 1
        ? json({ code: "TooManyRequests" }, 429)
        : url.pathname.endsWith("/workerPools")
          ? json(WORKER_POOL_LIST)
          : json(ENVIRONMENT_LIST)
    );
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listWorkerPools(ENV_PARAMS)).resolves.toEqual(WORKER_POOL_LIST);
    await expect(client.listEnvironments()).resolves.toEqual(ENVIRONMENT_LIST);
    expect(server.attempts).toBe(3);
    expect(server.hits("/subscriptions/unknown/providers/Microsoft.Web/hostingEnvironments")).toBe(0);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 gateway error and then succeeds", async () => {
    const server = new ChaosServer((_url, _init, call) =>
      call === 1 ? json({ code: "BadGateway" }, 502) : json(ENVIRONMENT)
    );
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getEnvironment(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.attempts).toBe(2);
  });

  test("retries a 503 service unavailable outage", async () => {
    const server = new ChaosServer((_url, _init, call) =>
      call <= 2 ? json({ code: "ServiceUnavailable" }, 503) : json(ENVIRONMENT)
    );
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEnvironment(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.attempts).toBe(3);
  });

  test("retries a 504 gateway timeout", async () => {
    const server = new ChaosServer((_url, _init, call) =>
      call === 1 ? json({ code: "GatewayTimeout" }, 504) : json(ENVIRONMENT_LIST)
    );
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listEnvironments()).resolves.toEqual(ENVIRONMENT_LIST);
    expect(server.attempts).toBe(2);
  });

  test("survives a 502, 503, 504 outage sequence", async () => {
    const statuses = [502, 503, 504];
    const server = new ChaosServer((_url, _init, call) => {
      const status = statuses[call - 1];
      return status === undefined ? json(ENVIRONMENT) : json({ code: `Outage${status}` }, status);
    });
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getEnvironment(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.attempts).toBe(4);
  });

  test("does not retry a non-retryable 500 internal error", async () => {
    const server = new ChaosServer(() => json({ code: "InternalServerError" }, 500));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getEnvironment(ENV_PARAMS)).rejects.toThrow("HTTP 500");
    expect(server.attempts).toBe(1);
  });

  test("replays the identical request body when a write is retried", async () => {
    const server = new ChaosServer((_url, _init, call) =>
      call === 1 ? json({ code: "ServiceUnavailable" }, 503) : json(ENVIRONMENT)
    );
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const body = { location: "westus", tags: { idempotency: "same" } };
    await client.createOrUpdateEnvironment(ENV_PARAMS, body);
    expect(server.calls.map((call) => call.body)).toEqual([JSON.stringify(body), JSON.stringify(body)]);
    expect(server.calls.every((call) => call.method === "PUT")).toBe(true);
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("aborts a hanging request once the per-attempt timeout elapses", async () => {
    const server = new ChaosServer((_url, init) => hanging(init));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, timeoutMs: 10, maxRetries: 0 });
    await expect(client.listEnvironments()).rejects.toThrow();
    expect(server.attempts).toBe(1);
  });

  test("retries after a timeout and succeeds on the next attempt", async () => {
    const server = new ChaosServer((_url, init, call) => (call === 1 ? hanging(init) : json(ENVIRONMENT)));
    const client = new OrchidClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      timeoutMs: 10,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    await expect(client.getEnvironment(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.attempts).toBe(2);
  });

  test("a caller abort during backoff stops further retries", async () => {
    const controller = new AbortController();
    const server = new ChaosServer(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 50, maxRetries: 3 });
    const pending = client.listEnvironments({ signal: controller.signal }).catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 10);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
    expect(server.attempts).toBe(1);
  });

  test("an already aborted signal never reaches the network", async () => {
    const controller = new AbortController();
    controller.abort();
    const server = new ChaosServer(() => json(ENVIRONMENT));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 2 });
    await expect(client.getEnvironment(ENV_PARAMS, { signal: controller.signal })).rejects.toThrow();
    expect(server.attempts).toBe(0);
  });

  test("forwards an abort that fires while the request is in flight", async () => {
    const controller = new AbortController();
    const server = new ChaosServer((_url, init) => hanging(init));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, timeoutMs: 5_000, maxRetries: 0 });
    const pending = client.listEnvironments({ signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toThrow();
    expect(server.attempts).toBe(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = new ChaosServer(() => new Response('{"value": [', { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const error = await client.listEnvironments().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("keeps the raw text body of a malformed error response", async () => {
    const server = new ChaosServer(() => new Response("<html>oops</html>", { status: 500 }));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const error = await client.listEnvironments().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>oops</html>");
    }
  });

  test("retries a 429 whose body is malformed JSON", async () => {
    const server = new ChaosServer((_url, _init, call) =>
      call === 1 ? new Response("not-json", { status: 429 }) : json(ENVIRONMENT)
    );
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getEnvironment(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.attempts).toBe(2);
  });

  test("treats an empty 204 No Content delete as success", async () => {
    const server = new ChaosServer(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 2 });
    await expect(client.deleteEnvironment(ENV_PARAMS)).resolves.toBeUndefined();
    expect(server.attempts).toBe(1);
  });

  test("treats an empty 202 Accepted as success without retrying", async () => {
    const server = new ChaosServer(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 2 });
    await expect(client.reboot(ENV_PARAMS)).resolves.toBeUndefined();
    expect(server.attempts).toBe(1);
  });

  test("returns undefined for a 200 with an empty body", async () => {
    const server = new ChaosServer(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listEnvironments()).resolves.toBeUndefined();
  });

  test("preserves a JSON null body", async () => {
    const server = new ChaosServer(() => json(null));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.getEnvironment(ENV_PARAMS)).resolves.toBeNull();
  });

  test("rejects a truncated stream body as malformed JSON", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('{"value": ['));
        controller.close();
      },
    });
    const server = new ChaosServer(() => new Response(stream, { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listEnvironments()).rejects.toThrow("Malformed JSON response");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("collapses a burst of concurrent calls into a single token refresh", async () => {
    const server = new ChaosServer(() => json(ENVIRONMENT));
    let refreshes = 0;
    const client = createClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all([
      client.getEnvironment(ENV_PARAMS),
      client.getWorkerPool(POOL_PARAMS),
      client.listEnvironments(),
      client.listWorkerPools(ENV_PARAMS),
      client.listOperations(ENV_PARAMS),
    ]);
    expect(results).toHaveLength(5);
    expect(refreshes).toBe(1);
    expect(server.calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("a later wave refreshes again after the first flight settles", async () => {
    const server = new ChaosServer(() => json(ENVIRONMENT));
    let refreshes = 0;
    const client = createClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getEnvironment(ENV_PARAMS), client.listEnvironments()]);
    await Promise.all([client.getEnvironment(ENV_PARAMS), client.listEnvironments()]);
    expect(refreshes).toBe(2);
    expect(server.calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-1",
      "Bearer token-2",
      "Bearer token-2",
    ]);
  });

  test("a rejected refresh clears the single-flight slot for the next call", async () => {
    const server = new ChaosServer(() => json(ENVIRONMENT));
    let attempts = 0;
    const client = createClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh exploded");
        }
        return "recovered";
      },
    });
    await expect(Promise.all([client.getEnvironment(ENV_PARAMS), client.listEnvironments()])).rejects.toThrow(
      "refresh exploded"
    );
    await expect(client.getEnvironment(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(attempts).toBe(2);
    expect(server.calls.at(-1)?.headers.get("Authorization")).toBe("Bearer recovered");
  });

  test("a synchronous throw inside the token provider is surfaced and does not wedge the client", async () => {
    const server = new ChaosServer(() => json(ENVIRONMENT));
    let calls = 0;
    const client = createClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      accessToken: () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("sync failure");
        }
        return "token-after-failure";
      },
    });
    await expect(client.getEnvironment(ENV_PARAMS)).rejects.toThrow("sync failure");
    await expect(client.getEnvironment(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
  });

  test("an empty refreshed token omits the Authorization header", async () => {
    const server = new ChaosServer(() => json(ENVIRONMENT));
    const client = createClient({ fetch: server.fetch, subscriptionId: SUB_ID, accessToken: async () => "" });
    await client.getEnvironment(ENV_PARAMS);
    expect(server.calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("refreshes once per retry attempt after a transient outage", async () => {
    const server = new ChaosServer((_url, _init, call) =>
      call === 1 ? json({ code: "ServiceUnavailable" }, 503) : json(ENVIRONMENT)
    );
    let refreshes = 0;
    const client = createClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getEnvironment(ENV_PARAMS);
    expect(server.attempts).toBe(2);
    expect(refreshes).toBe(2);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("tool handlers report retried failures as structured errors", async () => {
    const server = new ChaosServer(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.name === "ase_get");
    if (!tool) {
      throw new Error("ase_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: ENVIRONMENT_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(server.attempts).toBe(2);
  });

  test("invalid tool input is rejected before any network dispatch", async () => {
    const server = new ChaosServer(() => json(ENVIRONMENT));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID }));
    const result = await mcp.callTool("ase_get", {
      resourceGroupName: RESOURCE_GROUP,
      name: ENVIRONMENT_NAME,
      extra: 1,
    });
    expect(result.isError).toBe(true);
    expect(server.attempts).toBe(0);
  });

  test("concurrent MCP tool calls share one token refresh", async () => {
    const server = new ChaosServer(() => json(ENVIRONMENT_LIST));
    let refreshes = 0;
    const mcp = createMcpServer(
      createClient({
        fetch: server.fetch,
        subscriptionId: SUB_ID,
        accessToken: async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 5));
          return "shared-token";
        },
      })
    );
    const scope = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, name: ENVIRONMENT_NAME };
    await Promise.all([
      mcp.callTool("ase_list", {}),
      mcp.callTool("ase_list_by_resource_group", scope),
      mcp.callTool("ase_get", scope),
      mcp.callTool("ase_list_worker_pools", scope),
    ]);
    expect(refreshes).toBe(1);
    expect(server.calls.every((call) => call.headers.get("Authorization") === "Bearer shared-token")).toBe(true);
  });

  test("a 204 delete tool returns a null text payload", async () => {
    const server = new ChaosServer(() => new Response(null, { status: 204 }));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID }));
    const result = await mcp.callTool("ase_delete", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: ENVIRONMENT_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});
