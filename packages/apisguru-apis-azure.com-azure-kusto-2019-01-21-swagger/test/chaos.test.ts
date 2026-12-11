import { describe, expect, test } from "bun:test";
import { ApiError, KustoClient, type FetchLike, type TokenProvider } from "../src/client";
import { createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "kustorptest";
const CLUSTER = "KustoClusterRPTest4";
const DATABASE = "KustoDatabase8";

const SUB = { subscriptionId: SUBSCRIPTION };
const SCOPE = { ...SUB, resourceGroupName: RESOURCE_GROUP };
const CLUSTER_SCOPE = { ...SCOPE, clusterName: CLUSTER };
const DB_SCOPE = { ...CLUSTER_SCOPE, databaseName: DATABASE };

interface Call {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly aborted: boolean;
}

interface MockServer {
  readonly fetch: FetchLike;
  readonly calls: Call[];
}

function mockServer(handler: (call: number, init: RequestInit | undefined) => Response | Promise<Response>): MockServer {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: Call = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      aborted: init?.signal?.aborted ?? false,
    };
    calls.push(call);
    return handler(calls.length, init);
  };
  return { fetch: fetchImpl, calls };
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

function makeProvider(): { provider: TokenProvider; refreshes: () => number; current: () => string } {
  let current = "token-v1";
  let refreshes = 0;
  const provider: TokenProvider = {
    getToken: async (options) => {
      if (options?.forceRefresh === true) {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        current = `token-v${refreshes + 1}`;
      }
      return current;
    },
  };
  return { provider, refreshes: () => refreshes, current: () => current };
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("retries a 429 with a numeric Retry-After and then succeeds", async () => {
    const server = mockServer((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0.01" }) : json({ value: [] })
    );
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 2, baseDelayMs: 1 });
    const started = performance.now();
    await expect(client.call("Clusters_List", SUB)).resolves.toEqual({ value: [] });
    expect(server.calls).toHaveLength(2);
    expect(performance.now() - started).toBeGreaterThanOrEqual(5);
  });

  test("accepts an HTTP-date Retry-After header without stalling", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const server = mockServer((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": past }) : json({ value: [] })
    );
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [] });
    expect(server.calls).toHaveLength(2);
  });

  test("falls back to exponential backoff when Retry-After is unparsable", async () => {
    const server = mockServer((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "not-a-date" }) : json({ value: [] })
    );
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.call("Clusters_ListSkus", SUB)).resolves.toEqual({ value: [] });
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces ApiError 429 once every retry is exhausted", async () => {
    const server = mockServer(() => json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }));
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.call("Clusters_List", SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
    expect(server.calls).toHaveLength(3);
  });
});

describe("chaos: transient outage retries", () => {
  test("retries a single 502 and returns the recovered payload", async () => {
    const server = mockServer((call) =>
      call === 1 ? json({}, 502) : json({ value: [{ name: "L8", tier: "Standard" }] })
    );
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.call("Clusters_ListSkus", SUB)).resolves.toEqual({
      value: [{ name: "L8", tier: "Standard" }],
    });
    expect(server.calls).toHaveLength(2);
  });

  test("rides out 503 twice within the retry budget", async () => {
    const server = mockServer((call) => (call <= 2 ? json({}, 503) : json({ value: [] })));
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.call("Databases_ListByCluster", CLUSTER_SCOPE)).resolves.toEqual({ value: [] });
    expect(server.calls).toHaveLength(3);
  });

  test("gives up on a persistent 504 with the status preserved", async () => {
    const server = mockServer(() => json({ message: "gateway timeout" }, 504));
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.call("Clusters_Get", CLUSTER_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(server.calls).toHaveLength(2);
  });

  test("retries network failures and recovers", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("ECONNRESET");
      }
      return json({ value: [] });
    };
    const client = new KustoClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
  });

  test("propagates persistent network failures after the retry budget", async () => {
    const server = mockServer(() => {
      throw new Error("ENOTFOUND management.azure.com");
    });
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes("ENOTFOUND")).toBe(true);
    }
    expect(server.calls).toHaveLength(3);
  });

  test("does not retry deterministic 4xx failures", async () => {
    const server = mockServer(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.call("Operations_List")).rejects.toBeInstanceOf(ApiError);
    expect(server.calls).toHaveLength(1);
  });

  test("recovers from a mixed 503/429/502 storm", async () => {
    const statuses = [503, 429, 502];
    const server = mockServer((call) => {
      const status = statuses[call - 1];
      return status === undefined ? json({ value: [] }) : json({ message: `outage ${status}` }, status);
    });
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.call("Clusters_ListByResourceGroup", SCOPE)).resolves.toEqual({ value: [] });
    expect(server.calls).toHaveLength(4);
  });
});

describe("chaos: AbortController timeouts and cancellation", () => {
  test("aborts a hanging request at the configured timeout", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal === undefined || signal === null) {
          reject(new Error("missing abort signal"));
          return;
        }
        signal.addEventListener("abort", () => reject(new Error("aborted by client timeout")), { once: true });
      });
    const client = new KustoClient({ fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("aborted by client timeout");
    }
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const server = mockServer(() => json({ value: [] }));
    const client = new KustoClient({ fetch: server.fetch });
    const controller = new AbortController();
    controller.abort();
    const error = await client.call("Operations_List", {}, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
      expect(error.message).toBe("The operation was aborted");
    }
    expect(server.calls).toHaveLength(0);
  });

  test("forwards a caller abort that fires mid-flight", async () => {
    const slow: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        signal?.addEventListener("abort", () => reject(new Error("caller aborted")), { once: true });
      });
    const client = new KustoClient({ fetch: slow, timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.call("Operations_List", {}, { signal: controller.signal }).catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 5);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("clears the timeout timer so fast requests leave no pending work", async () => {
    const server = mockServer(() => json({ value: [] }));
    const client = new KustoClient({ fetch: server.fetch, timeoutMs: 10 });
    await client.call("Operations_List");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(server.calls).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = mockServer(() => new Response("{not-json", { status: 200 }));
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("keeps malformed error bodies as raw text", async () => {
    const server = mockServer(() => new Response("<html>bad gateway</html>", { status: 400 }));
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>bad gateway</html>");
      expect(error.status).toBe(400);
    }
  });

  test("handles an empty 204 delete response", async () => {
    const server = mockServer(() => empty(204));
    const client = new KustoClient({ fetch: server.fetch });
    await expect(client.call("Clusters_Delete", CLUSTER_SCOPE)).resolves.toBeUndefined();
    expect(server.calls[0]?.method).toBe("DELETE");
  });

  test("handles an empty 202 long-running response", async () => {
    const server = mockServer(() => empty(202));
    const client = new KustoClient({ fetch: server.fetch });
    await expect(client.call("Clusters_Start", CLUSTER_SCOPE)).resolves.toBeUndefined();
    await expect(client.call("Clusters_Stop", CLUSTER_SCOPE)).resolves.toBeUndefined();
  });

  test("handles an empty 200 body as undefined data", async () => {
    const server = mockServer(() => empty(200));
    const client = new KustoClient({ fetch: server.fetch });
    await expect(client.call("Databases_Get", DB_SCOPE)).resolves.toBeUndefined();
  });

  test("retries a truncated body that arrives with a retryable status", async () => {
    const server = mockServer((call) =>
      call === 1 ? new Response('{"value":[', { status: 503 }) : json({ value: [] })
    );
    const client = new KustoClient({ fetch: server.fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [] });
    expect(server.calls).toHaveLength(2);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("single-flights one refresh across concurrent 401 responses", async () => {
    const { provider, refreshes } = makeProvider();
    const server = mockServer((_call, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer token-v1" ? json({ error: { code: "Unauthorized" } }, 401) : json({ value: [] });
    });
    const client = new KustoClient({ fetch: server.fetch, tokenProvider: provider, maxRetries: 0 });
    const results = await Promise.all(Array.from({ length: 10 }, () => client.call("Clusters_List", SUB)));
    expect(results).toHaveLength(10);
    expect(results.every((result) => (result as { value?: unknown[] }).value?.length === 0)).toBe(true);
    expect(refreshes()).toBe(1);
    const withV1 = server.calls.filter((call) => call.headers.get("Authorization") === "Bearer token-v1");
    const withV2 = server.calls.filter((call) => call.headers.get("Authorization") === "Bearer token-v2");
    expect(withV1).toHaveLength(10);
    expect(withV2).toHaveLength(10);
  });

  test("reuses the refreshed token for later requests without another refresh", async () => {
    const { provider, refreshes } = makeProvider();
    const server = mockServer((_call, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer token-v1" ? json({}, 401) : json({ value: [] });
    });
    const client = new KustoClient({ fetch: server.fetch, tokenProvider: provider, maxRetries: 0 });
    await client.call("Operations_List");
    await client.call("Operations_List");
    expect(refreshes()).toBe(1);
  });

  test("allows a second refresh wave after the first one settles", async () => {
    const { provider, refreshes } = makeProvider();
    let rejectNext = true;
    const server = mockServer((_call, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer token-v1" || (rejectNext && auth === "Bearer token-v2")) {
        return json({}, 401);
      }
      return json({ value: [] });
    });
    const client = new KustoClient({ fetch: server.fetch, tokenProvider: provider, maxRetries: 0 });
    const failed = await client.call("Operations_List").catch((err: unknown) => err);
    expect(failed instanceof ApiError).toBe(true);
    expect(refreshes()).toBe(1);

    rejectNext = false;
    await client.call("Operations_List");
    expect(refreshes()).toBe(1);

    rejectNext = true;
    await Promise.all([client.call("Operations_List"), client.call("Operations_List")]);
    expect(refreshes()).toBe(2);
  });

  test("propagates a refresh failure without leaking the stale token", async () => {
    const secret = "stale-secret-token";
    let refreshed = false;
    const provider: TokenProvider = {
      getToken: async (options) => {
        if (options?.forceRefresh === true) {
          refreshed = true;
          throw new Error(`refresh failed for ${secret}`);
        }
        return secret;
      },
    };
    const server = mockServer(() => json({}, 401));
    const client = new KustoClient({ fetch: server.fetch, tokenProvider: provider, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(refreshed).toBe(true);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secret)).toBe(false);
      expect(error.message.includes("[REDACTED]")).toBe(true);
    }
  });

  test("surfaces a 401 as ApiError when no token provider is configured", async () => {
    const server = mockServer(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new KustoClient({ fetch: server.fetch, token: "static-token", maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(server.calls).toHaveLength(1);
  });

  test("redacts provider tokens embedded in transport errors", async () => {
    const secret = "provider-secret-token";
    const provider: TokenProvider = { getToken: async () => secret };
    const server = mockServer(() => {
      throw new Error(`socket closed while using ${secret}`);
    });
    const client = new KustoClient({ fetch: server.fetch, tokenProvider: provider, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secret)).toBe(false);
      expect(error.message.includes("[REDACTED]")).toBe(true);
    }
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool reports the retried success after a 503", async () => {
    const server = mockServer((call) => (call === 1 ? json({}, 503) : json({ value: [] })));
    const tools = createMcpTools(new KustoClient({ fetch: server.fetch, maxRetries: 1, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.name === "clusters_list");
    if (!tool) {
      throw new Error("clusters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[]}');
    expect(server.calls).toHaveLength(2);
  });

  test("MCP tool surfaces the exhausted 429 status", async () => {
    const server = mockServer(() => json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }));
    const tools = createMcpTools(new KustoClient({ fetch: server.fetch, maxRetries: 1, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    expect(server.calls).toHaveLength(2);
  });

  test("MCP tool reports malformed JSON as an error", async () => {
    const server = mockServer(() => new Response("<<broken>>", { status: 200 }));
    const tools = createMcpTools(new KustoClient({ fetch: server.fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "clusters_get");
    if (!tool) {
      throw new Error("clusters_get tool missing");
    }
    const result = await tool.handler(CLUSTER_SCOPE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("200: Malformed JSON response");
  });

  test("MCP tool handles an empty 204 delete", async () => {
    const server = mockServer(() => empty(204));
    const tools = createMcpTools(new KustoClient({ fetch: server.fetch }));
    const tool = tools.find((entry) => entry.name === "databases_delete");
    if (!tool) {
      throw new Error("databases_delete tool missing");
    }
    const result = await tool.handler(DB_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});
