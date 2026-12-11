import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type CapacityPool,
  type FetchLike,
  type Volume,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "D633CC2E-722B-4AE1-B636-BBD9E4C60ED9";
const RESOURCE_GROUP = "myRG";
const ACCOUNT = "account1";
const POOL = "pool1";
const VOLUME = "volume1";

const ACCOUNTS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.NetApp/netAppAccounts`;
const ACCOUNT_PATH = `${ACCOUNTS_PATH}/${ACCOUNT}`;
const POOL_PATH = `${ACCOUNT_PATH}/capacityPools/${POOL}`;
const VOLUME_PATH = `${POOL_PATH}/volumes/${VOLUME}`;

const POOL_BODY: CapacityPool = {
  id: POOL_PATH,
  location: "eastus",
  name: `${ACCOUNT}/${POOL}`,
  properties: { provisioningState: "Succeeded", serviceLevel: "Premium", size: 4398046511104 },
  type: "Microsoft.NetApp/netAppAccounts/capacityPools",
};

const VOLUME_BODY: Volume = {
  id: VOLUME_PATH,
  location: "eastus",
  name: `${ACCOUNT}/${POOL}/${VOLUME}`,
  properties: {
    creationToken: "some-amazing-filepath",
    provisioningState: "Succeeded",
    subnetId: "/subscriptions/x/resourceGroups/myRP/providers/Microsoft.Network/virtualNetworks/v/subnets/s",
    usageThreshold: 107374182400,
  },
  type: "Microsoft.NetApp/netAppAccounts/capacityPools/volumes",
};

interface RecordedCall {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
  at: number;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

interface MockServer {
  fetch: FetchLike;
  calls: RecordedCall[];
}

function server(responder: Responder): MockServer {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      at: Date.now(),
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function raw(text: string, status = 200): Response {
  return new Response(text, { status, headers: { "Content-Type": "text/plain" } });
}

function empty(status: number): Response {
  return new Response(null, { status });
}

/** Deterministic stateful script: entry N is served for the Nth call, the last entry repeats. */
function script(steps: readonly (() => Response)[]): Responder {
  return (_call, index) => {
    const step = steps[Math.min(index, steps.length - 1)];
    if (!step) {
      throw new Error("empty response script");
    }
    return step();
  };
}

/** Fetch double that only settles when its response delay elapses or the attempt is aborted. */
function abortable(responder: () => Response, delayMs: number): FetchLike {
  return (_input, init) =>
    new Promise<Response>((resolve, reject) => {
      const timer = setTimeout(() => resolve(responder()), delayMs);
      const signal = init?.signal;
      const onAbort = (): void => {
        clearTimeout(timer);
        reject(new Error("aborted by signal"));
      };
      if (!signal) {
        return;
      }
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    });
}

const ACCOUNT_SCOPE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT } as const;
const POOL_SCOPE = { ...ACCOUNT_SCOPE, poolName: POOL } as const;
const VOLUME_SCOPE = { ...POOL_SCOPE, volumeName: VOLUME } as const;

describe("chaos: rate limiting and transient outages", () => {
  test("429 honouring Retry-After delta-seconds backs off before retrying", async () => {
    const mock = server(
      script([() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0.05" }), () => json(POOL_BODY)])
    );
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    const pool = await client.getPool(POOL_SCOPE);
    const elapsed = Date.now() - started;
    expect(pool.properties.serviceLevel).toBe("Premium");
    expect(mock.calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("429 honouring an HTTP-date Retry-After in the past retries immediately", async () => {
    const pastDate = new Date(Date.now() - 60_000).toUTCString();
    const mock = server(
      script([() => json({ code: "TooManyRequests" }, 429, { "Retry-After": pastDate }), () => json(POOL_BODY)])
    );
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 2, baseDelayMs: 500 });
    const started = Date.now();
    await client.getPool(POOL_SCOPE);
    expect(mock.calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(400);
  });

  test("an unparseable Retry-After falls back to exponential base delay", async () => {
    const mock = server(
      script([() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "soon-ish" }), () => json(POOL_BODY)])
    );
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 1, baseDelayMs: 20 });
    await client.getPool(POOL_SCOPE);
    expect(mock.calls).toHaveLength(2);
    const gap = (mock.calls[1]?.at ?? 0) - (mock.calls[0]?.at ?? 0);
    expect(gap).toBeGreaterThanOrEqual(15);
  });

  test("exhausted 429 surfaces an ApiError carrying the parsed body", async () => {
    const mock = server(script([() => json({ code: "TooManyRequests", retry: true }, 429)]));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.getPool(POOL_SCOPE).catch((thrown: unknown) => thrown);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", retry: true });
      expect(error.message).toContain("HTTP 429");
    }
    expect(mock.calls).toHaveLength(3);
  });

  test("502 Bad Gateway is retried and then succeeds", async () => {
    const mock = server(script([() => json({ code: "BadGateway" }, 502), () => json(VOLUME_BODY)]));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 2, baseDelayMs: 1 });
    const volume = await client.getVolume(VOLUME_SCOPE);
    expect(volume.properties.creationToken).toBe("some-amazing-filepath");
    expect(mock.calls).toHaveLength(2);
  });

  test("503 across two attempts is retried until the third attempt succeeds", async () => {
    const mock = server(
      script([
        () => json({ code: "ServiceUnavailable" }, 503),
        () => json({ code: "ServiceUnavailable" }, 503),
        () => json(POOL_BODY),
      ])
    );
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 3, baseDelayMs: 1 });
    await client.getPool(POOL_SCOPE);
    expect(mock.calls).toHaveLength(3);
  });

  test("504 Gateway Timeout is retried then reported", async () => {
    const mock = server(script([() => json({ code: "GatewayTimeout" }, 504)]));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.listOperations().catch((thrown: unknown) => thrown);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("base delay grows the backoff between retry attempts", async () => {
    const mock = server(script([() => json({ code: "ServiceUnavailable" }, 503), () => json(POOL_BODY)]));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 2, baseDelayMs: 20 });
    await client.getPool(POOL_SCOPE);
    const firstGap = (mock.calls[1]?.at ?? 0) - (mock.calls[0]?.at ?? 0);
    expect(firstGap).toBeGreaterThanOrEqual(15);

    const deeper = server(script([() => json({ code: "ServiceUnavailable" }, 503), () => json(POOL_BODY)]));
    const deepClient = new OrchidClient({ fetch: deeper.fetch, subscriptionId: SUB_ID, maxRetries: 2, baseDelayMs: 60 });
    await deepClient.getPool(POOL_SCOPE);
    const deepGap = (deeper.calls[1]?.at ?? 0) - (deeper.calls[0]?.at ?? 0);
    expect(deepGap).toBeGreaterThanOrEqual(firstGap);
  });

  test("500 and 501 are not retried", async () => {
    const serverError = server(script([() => json({ code: "InternalError" }, 500)]));
    const client = new OrchidClient({ fetch: serverError.fetch, subscriptionId: SUB_ID, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getPool(POOL_SCOPE)).rejects.toThrow("HTTP 500");
    expect(serverError.calls).toHaveLength(1);

    const unsupported = server(script([() => json({ code: "NotSupported" }, 501)]));
    const other = new OrchidClient({ fetch: unsupported.fetch, subscriptionId: SUB_ID, maxRetries: 3, baseDelayMs: 1 });
    await expect(other.listOperations()).rejects.toThrow("HTTP 501");
    expect(unsupported.calls).toHaveLength(1);
  });

  test("network failures are retried and eventually succeed", async () => {
    let attempt = 0;
    const fetchImpl: FetchLike = async () => {
      attempt += 1;
      if (attempt < 3) {
        throw new TypeError("connection reset");
      }
      return json(POOL_BODY);
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 2, baseDelayMs: 1 });
    const pool = await client.getPool(POOL_SCOPE);
    expect(pool.name).toBe(`${ACCOUNT}/${POOL}`);
    expect(attempt).toBe(3);
  });

  test("exhausted network failures rethrow the underlying error", async () => {
    let attempt = 0;
    const fetchImpl: FetchLike = async () => {
      attempt += 1;
      throw new TypeError("socket hang up");
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.getPool(POOL_SCOPE).catch((thrown: unknown) => thrown);
    expect(error instanceof TypeError).toBe(true);
    expect(attempt).toBe(2);
  });

  test("a stateful mock progressing 429 then 503 then 200 recovers", async () => {
    const mock = server(
      script([
        () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }),
        () => json({ code: "ServiceUnavailable" }, 503),
        () => json(POOL_BODY),
      ])
    );
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 3, baseDelayMs: 1 });
    const pool = await client.getPool(POOL_SCOPE);
    expect(pool.properties.size).toBe(4398046511104);
    expect(mock.calls.map((call) => call.url.pathname)).toEqual([POOL_PATH, POOL_PATH, POOL_PATH]);
  });

  test("concurrent requests each retry independently against a shared stateful server", async () => {
    const mock = server((_call, index) => (index < 2 ? json({ code: "ServiceUnavailable" }, 503) : json(POOL_BODY)));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 3, baseDelayMs: 1 });
    const results = await Promise.all([client.getPool(POOL_SCOPE), client.getPool(POOL_SCOPE)]);
    expect(results.map((pool) => pool.properties.serviceLevel)).toEqual(["Premium", "Premium"]);
    expect(mock.calls).toHaveLength(4);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("AbortController timeout aborts a hanging attempt and exhausts retries", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async (input, init) => {
      attempts += 1;
      return abortable(() => json(POOL_BODY), 200)(input, init);
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, timeoutMs: 20, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.getPool(POOL_SCOPE).catch((thrown: unknown) => thrown);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("timed out after 20ms");
    }
    expect(attempts).toBe(2);
  });

  test("a timeout on the first attempt is retried and can succeed", async () => {
    let attempt = 0;
    const fetchImpl: FetchLike = async (input, init) => {
      attempt += 1;
      if (attempt === 1) {
        return abortable(() => json(POOL_BODY), 200)(input, init);
      }
      return json(POOL_BODY);
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, timeoutMs: 15, maxRetries: 1, baseDelayMs: 1 });
    const pool = await client.getPool(POOL_SCOPE);
    expect(pool.properties.serviceLevel).toBe("Premium");
    expect(attempt).toBe(2);
  });

  test("an external signal aborts the in-flight attempt without further retries", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetchImpl: FetchLike = async (input, init) => {
      calls += 1;
      setTimeout(() => controller.abort(), 5);
      return abortable(() => json(POOL_BODY), 200)(input, init);
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, timeoutMs: 5_000, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.getPool(POOL_SCOPE, { signal: controller.signal }).catch((thrown: unknown) => thrown);
    expect(error instanceof Error).toBe(true);
    expect(calls).toBe(1);
  });

  test("an already aborted signal short-circuits before any network call", async () => {
    const mock = server(() => json(POOL_BODY));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 2 });
    await expect(client.getPool(POOL_SCOPE, { signal: controller.signal })).rejects.toThrow("aborted before attempt");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 raises a Malformed JSON ApiError", async () => {
    const mock = server(() => raw("{not-json", 200));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const error = await client.listOperations().catch((thrown: unknown) => thrown);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on an error status keeps the raw text body", async () => {
    const mock = server(() => raw("<html>upstream error</html>", 400));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const error = await client.getPool(POOL_SCOPE).catch((thrown: unknown) => thrown);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>upstream error</html>");
    }
  });

  test("empty 204 responses resolve to undefined for DELETE operations", async () => {
    const mock = server(() => empty(204));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.deletePool(POOL_SCOPE)).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.url.pathname).toBe(POOL_PATH);
  });

  test("empty 202 bodies resolve to undefined for replication actions", async () => {
    const mock = server(() => empty(202));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.breakReplication(VOLUME_SCOPE)).resolves.toBeUndefined();
    await expect(client.resyncReplication(VOLUME_SCOPE)).resolves.toBeUndefined();
    expect(mock.calls).toHaveLength(2);
  });

  test("a 200 body of literal null is preserved", async () => {
    const mock = server(() => raw("null", 200));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const result = await client.getPool(POOL_SCOPE);
    expect(result).toBeNull();
  });

  test("a 400 with a JSON error envelope is surfaced without retries", async () => {
    const mock = server(() => json({ code: "BadRequest", message: "invalid pool size" }, 400));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.getPool(POOL_SCOPE).catch((thrown: unknown) => thrown);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toEqual({ code: "BadRequest", message: "invalid pool size" });
    }
    expect(mock.calls).toHaveLength(1);
  });
});

describe("chaos: OAuth single-flight refresh races", () => {
  test("concurrent requests collapse into a single token refresh", async () => {
    const mock = server(() => json(POOL_BODY));
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.getPool(POOL_SCOPE),
      client.getPool(POOL_SCOPE),
      client.getPool(POOL_SCOPE),
      client.getPool(POOL_SCOPE),
      client.getPool(POOL_SCOPE),
    ]);
    expect(refreshes).toBe(1);
    const tokens = new Set(mock.calls.map((call) => call.headers.get("Authorization")));
    expect(tokens).toEqual(new Set(["Bearer token-1"]));
  });

  test("a later request triggers a fresh refresh after the previous one settled", async () => {
    const mock = server(() => json(POOL_BODY));
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getPool(POOL_SCOPE);
    expect(refreshes).toBe(1);
    await client.getPool(POOL_SCOPE);
    expect(refreshes).toBe(2);
    expect(mock.calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a failed refresh rejects every concurrent waiter and the next call retries", async () => {
    const mock = server(() => json(POOL_BODY));
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        if (refreshes === 1) {
          throw new Error("token endpoint unavailable");
        }
        return "recovered-token";
      },
    });
    const outcomes = await Promise.all([
      client.getPool(POOL_SCOPE).catch((thrown: unknown) => thrown),
      client.getPool(POOL_SCOPE).catch((thrown: unknown) => thrown),
    ]);
    expect(outcomes.every((outcome) => outcome instanceof Error)).toBe(true);
    expect(refreshes).toBe(1);
    const pool = await client.getPool(POOL_SCOPE);
    expect(pool.properties.serviceLevel).toBe("Premium");
    expect(refreshes).toBe(2);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer recovered-token");
  });

  test("a token is resolved once per request and reused across retries", async () => {
    const mock = server(script([() => json({ code: "TooManyRequests" }, 429), () => json(POOL_BODY)]));
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      maxRetries: 2,
      baseDelayMs: 1,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getPool(POOL_SCOPE);
    expect(refreshes).toBe(1);
    expect(mock.calls).toHaveLength(2);
    expect(mock.calls[1]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("a token containing CRLF is rejected before the request is sent", async () => {
    const mock = server(() => json(POOL_BODY));
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      accessToken: "abc\r\nX-Injected: evil",
    });
    await expect(client.getPool(POOL_SCOPE)).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("chaos: hostile inputs", () => {
  test("inherited prototype keys are not accepted as path parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/a/{__proto__}/b", {})).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/a/{constructor}/b", {})).toThrow("Missing required path parameter");
    const resolved = client.buildUrl("/a/{__proto__}/b", JSON.parse('{"__proto__":"safe"}'));
    expect(resolved.pathname).toBe("/a/safe/b");
  });

  test("a body carrying __proto__ does not pollute Object.prototype", async () => {
    const mock = server(() => json(POOL_BODY));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID });
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}');
    await client.createOrUpdatePool(POOL_SCOPE, hostile);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(mock.calls[0]?.body).toBe('{"__proto__":{"polluted":true}}');
  });

  test("path traversal and encoded separators are rejected for pool names", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/pools/{poolName}", { poolName: "../../secrets" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/pools/{poolName}", { poolName: "a\\b" })).toThrow("Unsafe path parameter");
    expect(client.buildUrl("/pools/{poolName}", { poolName: "pool 1" }).pathname).toBe("/pools/pool%201");
  });

  test("query parameters keep falsy values but drop null, undefined and empty strings", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const url = client.buildUrl("/x", {}, { zero: 0, flag: false, nothing: null, missing: undefined, blank: "" });
    expect(url.searchParams.get("zero")).toBe("0");
    expect(url.searchParams.get("flag")).toBe("false");
    expect(url.searchParams.has("nothing")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
    expect(url.searchParams.has("blank")).toBe(false);
  });

  test("a per-call api-version overrides the client default", async () => {
    const mock = server(() => json(POOL_BODY));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, apiVersion: "2019-10-01" });
    await client.getPool(POOL_SCOPE, { apiVersion: "2021-06-01" });
    await client.getPool(POOL_SCOPE);
    expect(mock.calls[0]?.url.searchParams.get("api-version")).toBe("2021-06-01");
    expect(mock.calls[1]?.url.searchParams.get("api-version")).toBe("2019-10-01");
  });
});

describe("chaos: MCP tool resilience", () => {
  test("an MCP tool retries a 429 and returns the JSON text result", async () => {
    const mock = server(script([() => json({ code: "TooManyRequests" }, 429), () => json(POOL_BODY)]));
    const tools = createMcpTools(new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 2, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.name === "netapp_pools_get");
    if (!tool) {
      throw new Error("netapp_pools_get tool missing");
    }
    const result = await tool.handler(POOL_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").properties.serviceLevel).toBe("Premium");
    expect(mock.calls).toHaveLength(2);
  });

  test("an MCP tool reports an exhausted 503 as a prefixed error result", async () => {
    const mock = server(() => json({ code: "ServiceUnavailable" }, 503));
    const mcp = createMcpServer(new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 1, baseDelayMs: 1 }));
    const result = await mcp.callTool("netapp_volumes_get", VOLUME_SCOPE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("an MCP tool surfaces a timeout as an error result", async () => {
    const fetchImpl: FetchLike = (input, init) => abortable(() => json(POOL_BODY), 200)(input, init);
    const mcp = createMcpServer(new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, timeoutMs: 15, maxRetries: 0 }));
    const result = await mcp.callTool("netapp_pools_get", POOL_SCOPE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out after 15ms");
  });

  test("an MCP tool rejects malformed JSON as an error result", async () => {
    const mock = server(() => raw("{broken", 200));
    const mcp = createMcpServer(new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, maxRetries: 0 }));
    const result = await mcp.callTool("netapp_operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Malformed JSON response");
  });

  test("MCP schema validation rejects out-of-range pool sizes before dispatch", async () => {
    const mock = server(() => json(POOL_BODY));
    const mcp = createMcpServer(new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID }));
    const result = await mcp.callTool("netapp_pools_create_or_update", {
      ...POOL_SCOPE,
      pool: { location: "eastus", properties: { serviceLevel: "Premium", size: 1 } },
    });
    expect(result.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });

  test("concurrent MCP tool calls share a single OAuth refresh", async () => {
    const mock = server(() => json(VOLUME_BODY));
    let refreshes = 0;
    const mcp = createMcpServer(
      new OrchidClient({
        fetch: mock.fetch,
        subscriptionId: SUB_ID,
        accessToken: async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 10));
          return `token-${refreshes}`;
        },
      })
    );
    await Promise.all([
      mcp.callTool("netapp_volumes_get", VOLUME_SCOPE),
      mcp.callTool("netapp_volumes_list", POOL_SCOPE),
      mcp.callTool("netapp_volumes_replication_status", VOLUME_SCOPE),
    ]);
    expect(refreshes).toBe(1);
    expect(mock.calls).toHaveLength(3);
  });

  test("MCP tools accept an empty 204 delete response", async () => {
    const mock = server(() => empty(204));
    const mcp = createMcpServer(new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID }));
    const result = await mcp.callTool("netapp_pools_delete", POOL_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});
