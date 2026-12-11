import { describe, expect, test } from "bun:test";
import { KafkaApiError } from "../src/client";
import {
  DEFAULT_MAX_DELAY_MS,
  OAuthTokenProvider,
  ResilientKafkaClient,
  abortReason,
  backoffDelay,
  createResilientClient,
  parseRetryAfter,
  sleep,
  type OAuthToken,
  type RetryEvent,
} from "../src/resilient";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

interface Harness {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

function mockFetch(responder: Responder): Harness {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal ?? undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function text(body: string, status: number, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

const CLUSTER = "arn:aws:kafka:us-east-1:123456789012:cluster/chaos/abc";
const BASE = "https://kafka.us-east-1.amazonaws.com";

function token(accessToken: string, ttlMs: number, now: number): OAuthToken {
  return { accessToken, expiresAt: now + ttlMs, tokenType: "Bearer" };
}

describe("parseRetryAfter", () => {
  test("parses delta seconds into milliseconds", () => {
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter(" 1.5 ")).toBe(1500);
  });

  test("parses an HTTP-date relative to now", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:27:58 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:00 GMT", now)).toBe(2000);
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:20:00 GMT", now)).toBe(0);
  });

  test("returns null for absent, empty or garbage values", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("   ")).toBeNull();
    expect(parseRetryAfter("soon")).toBeNull();
  });
});

describe("backoffDelay", () => {
  test("honours Retry-After and falls back to exponential backoff", () => {
    expect(backoffDelay(0, 10, 250)).toBe(250);
    expect(backoffDelay(0, 10, null)).toBe(10);
    expect(backoffDelay(3, 10, null)).toBe(80);
    expect(backoffDelay(0, 10, 0)).toBe(10);
  });

  test("clamps hostile Retry-After values to the ceiling", () => {
    expect(backoffDelay(0, 10, 3_600_000)).toBe(DEFAULT_MAX_DELAY_MS);
    expect(backoffDelay(20, 10, null)).toBe(DEFAULT_MAX_DELAY_MS);
    expect(backoffDelay(0, 10, 500, 100)).toBe(100);
  });
});

describe("abort helpers", () => {
  test("abortReason narrows a signal reason to an Error", () => {
    const controller = new AbortController();
    expect(abortReason(controller.signal).name).toBe("AbortError");
    controller.abort(new Error("custom stop"));
    expect(abortReason(controller.signal).message).toBe("custom stop");
    expect(abortReason(undefined).name).toBe("AbortError");
  });

  test("sleep resolves after the delay and rejects immediately when pre-aborted", async () => {
    const started = Date.now();
    await sleep(5);
    expect(Date.now() - started).toBeGreaterThanOrEqual(0);
    const controller = new AbortController();
    controller.abort();
    await expect(sleep(1000, controller.signal)).rejects.toThrow();
  });

  test("sleep is cancelled mid-wait by an abort", async () => {
    const controller = new AbortController();
    const pending = sleep(10_000, controller.signal);
    setTimeout(() => controller.abort(), 5);
    const started = Date.now();
    await expect(pending).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const events: RetryEvent[] = [];
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? text("slow down", 429, { "Retry-After": "0" })
        : json({ KafkaVersions: [{ Version: "3.5.1" }] })
    );
    const client = createResilientClient({ fetch, maxRetries: 2, baseDelayMs: 1, onRetry: (e) => events.push(e) });

    const res = await client.listKafkaVersions();

    expect(res.KafkaVersions?.[0]?.Version).toBe("3.5.1");
    expect(calls).toHaveLength(2);
    expect(events).toHaveLength(1);
    expect(events[0]?.status).toBe(429);
  });

  test("429 Retry-After in HTTP-date form is honoured without a long wait", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? text("slow down", 429, { "Retry-After": "Wed, 21 Oct 2015 07:20:00 GMT" })
        : json({ VpcConnections: [] })
    );
    const client = createResilientClient({ fetch, maxRetries: 1, baseDelayMs: 1, maxDelayMs: 5 });

    const res = await client.listVpcConnections();

    expect(res.VpcConnections).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("hostile Retry-After is clamped so retries stay fast", async () => {
    const events: RetryEvent[] = [];
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? text("slow down", 429, { "Retry-After": "86400" }) : json({ Tags: { a: "b" } })
    );
    const client = createResilientClient({
      fetch,
      maxRetries: 1,
      baseDelayMs: 1,
      maxDelayMs: 5,
      onRetry: (e) => events.push(e),
    });

    await client.listTagsForResource(CLUSTER);

    expect(calls).toHaveLength(2);
    expect(events[0]?.delayMs).toBe(5);
  });

  test("502, 503 and 504 are each retried until the service recovers", async () => {
    for (const status of [502, 503, 504]) {
      const { fetch, calls } = mockFetch((_call, index) =>
        index < 2 ? text("upstream down", status) : json({ NextToken: `${status}-ok` })
      );
      const client = createResilientClient({ fetch, maxRetries: 3, baseDelayMs: 1 });

      const res = await client.listNodes(CLUSTER);

      expect(res.NextToken).toBe(`${status}-ok`);
      expect(calls).toHaveLength(3);
    }
  });

  test("retries stop at maxRetries and surface the last status", async () => {
    const { fetch, calls } = mockFetch(() => text("unavailable", 503));
    const client = createResilientClient({ fetch, maxRetries: 2, baseDelayMs: 1 });

    let caught: unknown;
    try {
      await client.describeCluster(CLUSTER);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(KafkaApiError);
    expect((caught as KafkaApiError).status).toBe(503);
    expect(calls).toHaveLength(3);
  });

  test("non-retryable 400 fails fast with the parsed error code", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad arn" }, 400));
    const client = createResilientClient({ fetch, maxRetries: 5, baseDelayMs: 1 });

    const error = await client.describeCluster(CLUSTER).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(KafkaApiError);
    expect((error as KafkaApiError).code).toBe("bad arn");
    expect(calls).toHaveLength(1);
  });

  test("a 500 retry storm has bounded total attempts", async () => {
    const { fetch, calls } = mockFetch(() => text("boom", 500));
    const client = createResilientClient({ fetch, maxRetries: 4, baseDelayMs: 1 });

    await expect(client.listConfigurations()).rejects.toBeInstanceOf(KafkaApiError);
    expect(calls).toHaveLength(5);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging request times out through AbortController", async () => {
    const { fetch } = mockFetch(
      (call) =>
        new Promise<Response>((_resolve, reject) => {
          call.signal?.addEventListener("abort", () => reject(abortReason(call.signal)), { once: true });
        })
    );
    const client = createResilientClient({ fetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getBootstrapBrokers(CLUSTER)).rejects.toThrow();
  });

  test("a timeout is retried and can then succeed", async () => {
    const { fetch, calls } = mockFetch((call, index) => {
      if (index === 0) {
        return new Promise<Response>((_resolve, reject) => {
          call.signal?.addEventListener("abort", () => reject(abortReason(call.signal)), { once: true });
        });
      }
      return json({ BootstrapBrokerString: "b-2:9092" });
    });
    const client = createResilientClient({ fetch, timeoutMs: 5, maxRetries: 2, baseDelayMs: 1 });

    const res = await client.getBootstrapBrokers(CLUSTER);

    expect(res.BootstrapBrokerString).toBe("b-2:9092");
    expect(calls).toHaveLength(2);
  });

  test("a pre-aborted signal never reaches the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const controller = new AbortController();
    controller.abort();
    const client = createResilientClient({ fetch, signal: controller.signal, baseDelayMs: 1 });

    await expect(client.listClusters()).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("aborting during a retry backoff cancels the wait immediately", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => text("slow down", 429, { "Retry-After": "600" }));
    const client = createResilientClient({
      fetch,
      maxRetries: 3,
      baseDelayMs: 1,
      maxDelayMs: 600_000,
      signal: controller.signal,
    });

    const started = Date.now();
    const pending = client.listVpcConnections();
    setTimeout(() => controller.abort(), 10);

    await expect(pending).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("a 204 empty body resolves to an empty object", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createResilientClient({ fetch });

    const res = await client.tagResource(CLUSTER, { tags: { team: "core" } });

    expect(res).toEqual({});
  });

  test("truncated JSON on success is returned as raw text", async () => {
    const { fetch } = mockFetch(() => text('{"ClusterArn": "arn:aws:ka', 200));
    const client = createResilientClient({ fetch });

    const res = await client.describeCluster(CLUSTER);

    expect(typeof res).toBe("string");
    expect(String(res)).toContain("arn:aws:ka");
  });

  test("a malformed JSON error body is preserved on the KafkaApiError", async () => {
    const { fetch } = mockFetch(() => text("<html>gateway exploded", 400));
    const client = createResilientClient({ fetch, baseDelayMs: 1 });

    const error = await client.describeCluster(CLUSTER).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(KafkaApiError);
    expect((error as KafkaApiError).status).toBe(400);
    expect(String((error as KafkaApiError).body)).toContain("gateway exploded");
    expect((error as KafkaApiError).code).toBeUndefined();
  });

  test("whitespace-only success bodies resolve to an empty object", async () => {
    const { fetch } = mockFetch(() => text("   \n\t ", 200));
    const client = createResilientClient({ fetch });

    expect(await client.deleteClusterPolicy(CLUSTER)).toEqual({});
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent callers share a single in-flight refresh", async () => {
    let now = 1_000;
    let refreshes = 0;
    const provider = new OAuthTokenProvider({
      now: () => now,
      skewMs: 0,
      refresh: async () => {
        refreshes += 1;
        await sleep(10);
        return token(`tok-${refreshes}`, 60_000, now);
      },
    });

    const values = await Promise.all([
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
    ]);

    expect(refreshes).toBe(1);
    expect(provider.refreshes).toBe(1);
    expect(new Set(values)).toEqual(new Set(["tok-1"]));
  });

  test("a cached token is reused until it nears expiry", async () => {
    let now = 0;
    let refreshes = 0;
    const provider = new OAuthTokenProvider({
      now: () => now,
      skewMs: 100,
      refresh: async () => {
        refreshes += 1;
        return token(`tok-${refreshes}`, 1_000, now);
      },
    });

    expect(await provider.getToken()).toBe("tok-1");
    now = 500;
    expect(await provider.getToken()).toBe("tok-1");
    now = 950;
    expect(await provider.getToken()).toBe("tok-2");
    expect(refreshes).toBe(2);
  });

  test("a failed refresh rejects every waiter and the next call retries", async () => {
    let attempts = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        attempts += 1;
        await sleep(5);
        if (attempts === 1) {
          throw new Error("token endpoint down");
        }
        return token("tok-ok", 60_000, Date.now());
      },
    });

    const results = await Promise.allSettled([provider.getToken(), provider.getToken(), provider.getToken()]);
    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(await provider.getToken()).toBe("tok-ok");
    expect(attempts).toBe(2);
  });

  test("invalidate forces the next caller to refresh again", async () => {
    let refreshes = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        refreshes += 1;
        return token(`tok-${refreshes}`, 60_000, Date.now());
      },
    });

    expect(await provider.getToken()).toBe("tok-1");
    expect(provider.cached?.accessToken).toBe("tok-1");
    provider.invalidate();
    expect(provider.cached).toBeNull();
    expect(await provider.getToken()).toBe("tok-2");
  });

  test("a 401 invalidates the token and retries once with a fresh one", async () => {
    let refreshes = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        refreshes += 1;
        return token(`tok-${refreshes}`, 60_000, Date.now());
      },
    });
    const seen: string[] = [];
    const { fetch, calls } = mockFetch((call) => {
      const auth = call.headers.get("Authorization") ?? "";
      seen.push(auth);
      return auth === "tok-1" ? text("expired", 401) : json({ ClusterInfo: { ClusterName: "orders" } });
    });
    const client = createResilientClient({ fetch, tokenProvider: provider, baseDelayMs: 1 });

    const res = await client.describeCluster(CLUSTER);

    expect(res.ClusterInfo?.ClusterName).toBe("orders");
    expect(calls).toHaveLength(2);
    expect(seen).toEqual(["tok-1", "tok-2"]);
    expect(refreshes).toBe(2);
  });

  test("a burst of concurrent calls performs exactly one token refresh", async () => {
    let refreshes = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        refreshes += 1;
        await sleep(10);
        return token("tok-shared", 60_000, Date.now());
      },
    });
    const { fetch } = mockFetch(() => json({ VpcConnections: [] }));
    const client = createResilientClient({ fetch, tokenProvider: provider });

    await Promise.all([
      client.listVpcConnections(),
      client.listVpcConnections(),
      client.listVpcConnections(),
      client.listVpcConnections(),
    ]);

    expect(refreshes).toBe(1);
  });

  test("getAuthHeader is still honoured when no token provider is configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: {} }));
    const client = new ResilientKafkaClient({ fetch, getAuthHeader: () => "AWS4-HMAC-SHA256 signed" });

    await client.listTagsForResource(CLUSTER);

    expect(calls[0]?.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 signed");
  });
});

describe("chaos: request integrity", () => {
  test("every call targets the service origin with the documented method", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createResilientClient({ fetch });

    await client.untagResource(CLUSTER, ["team", "env"]);
    await client.rebootBroker(CLUSTER, { brokerIds: ["1"] });
    await client.updateSecurity(CLUSTER, { currentVersion: "v1" });

    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}/v1/tags/${encodeURIComponent(CLUSTER)}?tagKeys=team&tagKeys=env#tagKeys`);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[2]?.method).toBe("PATCH");
    for (const call of calls) {
      expect(new URL(call.url).origin).toBe(BASE);
    }
  });

  test("JSON bodies are serialised with the content type header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ClusterOperationArn: "op-1" }));
    const client = createResilientClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    await client.updateBrokerCount(CLUSTER, { currentVersion: "v1", targetNumberOfBrokerNodes: 4 });

    const call = calls[0];
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ currentVersion: "v1", targetNumberOfBrokerNodes: 4 });
  });

  test("unknown operations are rejected before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createResilientClient({ fetch });

    const error = await client.call("NotAnOperation" as "DescribeCluster").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect(String((error as Error).message)).toContain("Unknown operation");
    expect(calls).toHaveLength(0);
  });

  test("missing and traversing path params are rejected", () => {
    const client = createResilientClient();
    expect(() => client.buildUrl("/v1/clusters/{clusterArn}")).toThrow(/Missing required path parameter/);
    expect(() => client.buildUrl("/v1/clusters/{clusterArn}", { clusterArn: ".." })).toThrow(/Unsafe path segment/);
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/Foreign origin/);
  });
});
