import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  TokenManager,
  createClient,
  parseRetryAfter,
  type FetchLike,
  type Pool,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Handler = (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>;

/** Deterministic stateful mock HTTP transport. */
function statefulFetch(handler: Handler): { fetch: FetchLike; calls: Recorded[] } {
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

const POOL: Pool = {
  etag: 'W/"0x8D4EDFEBFADF4AB"',
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct/pools/testpool",
  name: "testpool",
  properties: { allocationState: "Steady", provisioningState: "Succeeded", vmSize: "STANDARD_D4" },
  type: "Microsoft.Batch/batchAccounts/pools",
};

const ACCOUNT_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "sampleacct" };

describe("chaos: 429 rate limiting", () => {
  test("honours a numeric Retry-After in seconds before retrying", async () => {
    const started = Date.now();
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0.05" }) : json(POOL)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, maxRetryDelayMs: 500 });
    await expect(client.poolGet({ ...ACCOUNT_PARAMS, poolName: "testpool" })).resolves.toEqual(POOL);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
  });

  test("parses an HTTP-date Retry-After header", () => {
    const future = new Date(Date.now() + 30_000).toUTCString();
    expect(parseRetryAfter(future)).toBeGreaterThan(25_000);
    expect(parseRetryAfter("7")).toBe(7000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("not-a-date")).toBeNull();
  });

  test("caps an absurd Retry-After at maxRetryDelayMs", async () => {
    const started = Date.now();
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "3600" }) : json(POOL)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, maxRetryDelayMs: 40 });
    await expect(client.poolGet({ ...ACCOUNT_PARAMS, poolName: "testpool" })).resolves.toEqual(POOL);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("surfaces ApiError with retryAfterMs once 429 retries are exhausted", async () => {
    const { fetch, calls } = statefulFetch(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, maxRetryDelayMs: 10 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.retryAfterMs).toBe(0);
    }
    expect(calls).toHaveLength(3);
  });

  test("jittered exponential backoff never exceeds the delay cap", async () => {
    const started = Date.now();
    const { fetch, calls } = statefulFetch(() => json({ code: "TooManyRequests" }, 429));
    const client = new OrchidClient({ fetch, baseDelayMs: 5, maxRetries: 3, maxRetryDelayMs: 15 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 429");
    expect(calls).toHaveLength(4);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("recovers from 502 then 503 then 504", async () => {
    const statuses = [502, 503, 504];
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call <= statuses.length ? json({ message: "transient" }, statuses[call - 1] ?? 503) : json(POOL)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.poolGet({ ...ACCOUNT_PARAMS, poolName: "testpool" })).resolves.toEqual(POOL);
    expect(calls).toHaveLength(4);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "GET", "GET"]);
  });

  test("retries an idempotent PUT request after a 503", async () => {
    const { fetch, calls } = statefulFetch((_url, _init, call) => (call === 1 ? json({}, 503) : json(POOL)));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.poolCreate({ ...ACCOUNT_PARAMS, poolName: "testpool", body: { properties: {} } });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.body).toBe(calls[1]?.body);
  });

  test("a network failure is retried and then succeeds", async () => {
    const { fetch, calls } = statefulFetch((_url, _init, call) => {
      if (call === 1) {
        throw new TypeError("fetch failed");
      }
      return json(POOL);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.poolGet({ ...ACCOUNT_PARAMS, poolName: "testpool" })).resolves.toEqual(POOL);
    expect(calls).toHaveLength(2);
  });

  test("a persistent network failure rejects after the retry budget", async () => {
    const { fetch, calls } = statefulFetch(() => {
      throw new TypeError("fetch failed");
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).rejects.toThrow("fetch failed");
    expect(calls).toHaveLength(3);
  });

  test("does not retry a 404", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: { code: "ResourceNotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.poolGet({ ...ACCOUNT_PARAMS, poolName: "testpool" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hung request after timeoutMs and retries", async () => {
    const { fetch, calls } = statefulFetch((_url, init, call) => {
      if (call === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")));
        });
      }
      return json(POOL);
    });
    const client = new OrchidClient({ fetch, timeoutMs: 20, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.poolGet({ ...ACCOUNT_PARAMS, poolName: "testpool" })).resolves.toEqual(POOL);
    expect(calls).toHaveLength(2);
  });

  test("a caller signal aborts the in-flight request", async () => {
    const controller = new AbortController();
    const { fetch } = statefulFetch((_url, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("caller aborted")));
        setTimeout(() => controller.abort(), 5);
      });
    });
    const client = new OrchidClient({ fetch, timeoutMs: 5000, maxRetries: 2 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("caller aborted");
  });

  test("an already-aborted signal rejects before any request", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = statefulFetch(() => json(POOL));
    const client = new OrchidClient({ fetch });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toHaveLength(0);
  });

  test("aborting during the backoff sleep rejects promptly", async () => {
    const controller = new AbortController();
    const { fetch } = statefulFetch(() => json({}, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 200, maxRetries: 3, maxRetryDelayMs: 200 });
    const pending = client.operationsList({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("chaos: malformed payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const { fetch } = statefulFetch(() => new Response('{"value":[', { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text body of a malformed error response", async () => {
    const { fetch } = statefulFetch(() => new Response("<html>gateway error</html>", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>gateway error</html>");
    }
  });

  test("treats an empty 204 as undefined for delete operations", async () => {
    const { fetch, calls } = statefulFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.poolDelete({ ...ACCOUNT_PARAMS, poolName: "testpool" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("handles a 200 with an empty body without throwing", async () => {
    const { fetch } = statefulFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.batchAccountSynchronizeAutoStorageKeys(ACCOUNT_PARAMS)).resolves.toBeUndefined();
  });

  test("preserves a JSON literal null body on a 200 delete", async () => {
    const { fetch } = statefulFetch(() => new Response("null", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.applicationDelete({ ...ACCOUNT_PARAMS, applicationName: "app1" })).resolves.toBeNull();
  });
});

describe("chaos: OAuth refresh races", () => {
  function slowProvider(value: string, delayMs: number): { provider: () => Promise<string>; count: () => number } {
    let count = 0;
    return {
      provider: async () => {
        count += 1;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        return value;
      },
      count: () => count,
    };
  }

  test("concurrent requests share a single in-flight token refresh", async () => {
    const { provider, count } = slowProvider("token-1", 10);
    const { fetch, calls } = statefulFetch(() => json(POOL));
    const client = new OrchidClient({ fetch, getAccessToken: provider });
    await Promise.all(
      Array.from({ length: 8 }, () => client.poolGet({ ...ACCOUNT_PARAMS, poolName: "testpool" }))
    );
    expect(count()).toBe(1);
    expect(client.tokens.refreshCount).toBe(1);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a cached token is reused until it expires", async () => {
    const { provider, count } = slowProvider("token-1", 1);
    const { fetch } = statefulFetch(() => json(POOL));
    const client = new OrchidClient({ fetch, getAccessToken: provider, tokenTtlMs: 5000 });
    await client.operationsList();
    await client.operationsList();
    await client.operationsList();
    expect(count()).toBe(1);
  });

  test("an expired token triggers exactly one new refresh", async () => {
    const { provider, count } = slowProvider("token-1", 1);
    const { fetch } = statefulFetch(() => json(POOL));
    const client = new OrchidClient({ fetch, getAccessToken: provider, tokenTtlMs: 1 });
    await client.operationsList();
    await new Promise((resolve) => setTimeout(resolve, 10));
    await Promise.all([client.operationsList(), client.operationsList(), client.operationsList()]);
    expect(count()).toBe(2);
  });

  test("a 401 invalidates the cached token so the next call refreshes", async () => {
    let tokens = 0;
    const provider = async (): Promise<string> => {
      tokens += 1;
      return `token-${tokens}`;
    };
    const { fetch, calls } = statefulFetch(() => json({ error: { code: "ExpiredAuthenticationToken" } }, 401));
    const client = new OrchidClient({ fetch, getAccessToken: provider, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a rejected provider surfaces and does not poison later calls", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("token endpoint unavailable");
      }
      return "token-ok";
    };
    const { fetch } = statefulFetch(() => json({ value: [{ name: "Microsoft.Batch/batchAccounts/read" }] }));
    const client = new OrchidClient({ fetch, getAccessToken: provider, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("token endpoint unavailable");
    const recovered = await client.operationsList();
    expect(recovered.value?.[0]?.name).toBe("Microsoft.Batch/batchAccounts/read");
    expect(attempts).toBe(2);
  });

  test("TokenManager exposes deterministic single-flight semantics", async () => {
    let resolveProvider: ((value: string) => void) | undefined;
    let calls = 0;
    const manager = new TokenManager(undefined, () => {
      calls += 1;
      return new Promise<string>((resolve) => {
        resolveProvider = resolve;
      });
    });
    const waiters = [manager.get(), manager.get(), manager.get()];
    expect(calls).toBe(1);
    resolveProvider?.("shared");
    await expect(Promise.all(waiters)).resolves.toEqual(["shared", "shared", "shared"]);
    expect(manager.refreshCount).toBe(1);
  });

  test("a static access token is used when no provider is configured", async () => {
    const { fetch, calls } = statefulFetch(() => json(POOL));
    const client = createClient({ fetch, accessToken: "static-token" });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
    expect(client.tokens.refreshCount).toBe(0);
  });
});

describe("chaos: MCP server under failure", () => {
  test("maps a retried 503 into an error result with the status prefix", async () => {
    const { fetch, calls } = statefulFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("pool_get", { ...ACCOUNT_PARAMS, poolName: "testpool" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("reports malformed JSON as an error result", async () => {
    const { fetch } = statefulFetch(() => new Response("{broken", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("rejects out-of-range account names before any request", async () => {
    const { fetch, calls } = statefulFetch(() => json(POOL));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("batch_account_get", { ...ACCOUNT_PARAMS, accountName: "ab" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
  });

  test("application_list accepts a maxresults query without an application name", async () => {
    const { fetch, calls } = statefulFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("application_list", { ...ACCOUNT_PARAMS, maxresults: 3 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxresults")).toBe("3");
  });

  test("certificate_update accepts a body without extra entity headers", async () => {
    const { fetch, calls } = statefulFetch(() => json({ name: "sha1-abc" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("certificate_update", {
      ...ACCOUNT_PARAMS,
      certificateName: "sha1-abc",
      body: { properties: { data: "QUJD" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { data: "QUJD" } });
  });

  test("every tool rejects unknown extra properties", () => {
    for (const entry of MCP_TOOLS) {
      expect(entry.inputSchema.safeParse({ ...ACCOUNT_PARAMS, bogus: 1 }).success).toBe(false);
    }
  });

  test("every tool handler resolves to a well-formed result envelope", async () => {
    const { fetch } = statefulFetch(() => new Response("", { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const entry of server.listTools()) {
      const result = await server.callTool(entry.name, {});
      expect(result.content[0]?.type).toBe("text");
      expect(typeof result.content[0]?.text).toBe("string");
    }
  });
});
