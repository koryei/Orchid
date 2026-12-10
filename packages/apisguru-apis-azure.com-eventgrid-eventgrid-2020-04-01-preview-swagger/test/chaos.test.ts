import { describe, expect, test } from "bun:test";
import { TokenProvider } from "../src/auth";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";
const TOPIC = "exampletopic2";
const DOMAIN = "exampledomain1";

interface Call {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

interface MockOptions {
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly timeoutMs?: number;
  readonly getAuthHeader?: () => Promise<string | undefined> | string | undefined;
  readonly headers?: Record<string, string>;
}

function mockFetch(handler: (call: Call, index: number) => Response | Promise<Response>): {
  fetch: FetchLike;
  calls: Call[];
} {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: Call = {
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    return handler(call, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function client(fetch: FetchLike, options: MockOptions = {}): OrchidClient {
  return new OrchidClient({
    fetch,
    maxRetries: options.maxRetries ?? 2,
    baseDelayMs: options.baseDelayMs ?? 1,
    timeoutMs: options.timeoutMs ?? 15_000,
    getAuthHeader: options.getAuthHeader,
    headers: options.headers,
  });
}

/** Wraps a raw token in the `Bearer` scheme the API expects. */
async function bearer(provider: TokenProvider): Promise<string | undefined> {
  const token = await provider.get();
  return token === undefined ? undefined : `Bearer ${token}`;
}

/**
 * Stateful fake of the Event Grid management API: it keeps topic/domain
 * collections in memory, validates bearer tokens, and can inject rate-limit
 * and outage windows so retry behaviour is exercised end to end.
 */
class StatefulEventGrid {
  readonly topics = new Map<string, { location: string; provisioningState: string }>();
  readonly domains = new Map<string, { location: string }>();
  readonly calls: Call[] = [];
  private readonly clock: () => number;
  private readonly validTokens: Set<string>;
  private readonly retryAfter: string;
  private outage: number;
  private rateLimit: number;

  constructor(options: { clock: () => number; validTokens: string[]; retryAfter?: string }) {
    this.clock = options.clock;
    this.validTokens = new Set(options.validTokens);
    this.retryAfter = options.retryAfter ?? "0";
    this.outage = 0;
    this.rateLimit = 0;
  }

  issueToken(token: string): void {
    this.validTokens.add(token);
  }

  scheduleOutage(count: number): void {
    this.outage = count;
  }

  scheduleRateLimit(count: number): void {
    this.rateLimit = count;
  }

  readonly fetch: FetchLike = async (input, init) => {
    const call: Call = {
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    this.calls.push(call);
    if (this.rateLimit > 0) {
      this.rateLimit -= 1;
      return json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": this.retryAfter });
    }
    if (this.outage > 0) {
      this.outage -= 1;
      return json({ error: { code: "ServiceUnavailable" } }, 503);
    }
    const auth = call.headers.get("Authorization");
    const token = auth?.startsWith("Bearer ") ? auth.slice(7) : undefined;
    if (token === undefined || !this.validTokens.has(token)) {
      return json({ error: { code: "ExpiredAuthenticationToken" } }, 401);
    }
    const segments = call.url.pathname.split("/").filter(Boolean);
    const topicIndex = segments.lastIndexOf("topics");
    const topicName = topicIndex >= 0 ? segments[topicIndex + 1] : undefined;
    if (topicName !== undefined && topicIndex === segments.length - 2) {
      if (call.method === "GET") {
        const topic = this.topics.get(topicName);
        if (!topic) {
          return json({ error: { code: "ResourceNotFound" } }, 404);
        }
        return json({ name: topicName, location: topic.location, properties: { provisioningState: topic.provisioningState } });
      }
      if (call.method === "PUT") {
        const body = JSON.parse(call.body ?? "{}") as { location?: string };
        this.topics.set(topicName, { location: body.location ?? "westus2", provisioningState: "Succeeded" });
        return json({ name: topicName, location: body.location ?? "westus2" }, 201);
      }
      if (call.method === "DELETE") {
        this.topics.delete(topicName);
        return new Response(null, { status: 204 });
      }
    }
    const domainIndex = segments.lastIndexOf("domains");
    const domainName = domainIndex >= 0 ? segments[domainIndex + 1] : undefined;
    if (domainName !== undefined && domainIndex === segments.length - 2 && call.method === "GET") {
      const domain = this.domains.get(domainName);
      if (!domain) {
        return json({ error: { code: "ResourceNotFound" } }, 404);
      }
      return json({ name: domainName, location: domain.location });
    }
    if (call.method === "GET" && topicIndex === segments.length - 1) {
      return json({ value: [...this.topics.entries()].map(([name, topic]) => ({ name, ...topic })) });
    }
    return json({ error: { code: "UnhandledRoute", at: this.clock() } }, 400);
  };
}

/** A clock that only moves when the test advances it, so behaviour is deterministic. */
function manualClock(start = 0): { now: () => number; advance: (ms: number) => void } {
  let value = start;
  return {
    now: () => value,
    advance: (ms: number) => {
      value += ms;
    },
  };
}

describe("chaos: 429 rate limiting", () => {
  test("retries a 429 with a numeric Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const started = Date.now();
    await expect(client(fetch).topicTypesList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("honours an HTTP-date Retry-After by falling back to exponential backoff", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": new Date(Date.now() + 60_000).toUTCString() })
        : json({ value: [{ name: "ok" }] })
    );
    const result = await client(fetch, { baseDelayMs: 1 }).topicTypesList();
    expect(result.value?.[0]?.name).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("caps a hostile Retry-After header and surfaces ApiError after retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "slow down" }, 429, { "Retry-After": "999999" }));
    const started = Date.now();
    const error = await client(fetch, { maxRetries: 1 }).topicTypesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  test("statefully drains a rate-limit window before serving the topic", async () => {
    const clock = manualClock();
    const api = new StatefulEventGrid({ clock: clock.now, validTokens: ["t1"], retryAfter: "0" });
    api.topics.set(TOPIC, { location: "westus2", provisioningState: "Succeeded" });
    api.scheduleRateLimit(2);
    const auth = client(api.fetch, { getAuthHeader: () => "Bearer t1", maxRetries: 3 });
    const topic = await auth.topicsGet(SUB, RG, TOPIC);
    expect(topic.name).toBe(TOPIC);
    expect(api.calls).toHaveLength(3);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and reports ApiError with the status once exhausted`, async () => {
      const { fetch, calls } = mockFetch(() => json({ message: `outage ${status}` }, status));
      const error = await client(fetch, { maxRetries: 2 }).topicsListBySubscription(SUB).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(status);
        expect(error.body).toEqual({ message: `outage ${status}` });
      }
      expect(calls).toHaveLength(3);
    });

    test(`recovers from a single ${status} blip`, async () => {
      const { fetch, calls } = mockFetch((_call, index) =>
        index === 1 ? json({ message: "blip" }, status) : json({ value: [{ name: TOPIC }] })
      );
      const result = await client(fetch).topicsListByResourceGroup(SUB, RG);
      expect(result.value?.[0]?.name).toBe(TOPIC);
      expect(calls).toHaveLength(2);
    });
  }

  test("does not retry a 404 and keeps the parsed error body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ResourceNotFound" } }, 404));
    const error = await client(fetch, { maxRetries: 3 })
      .topicsGet(SUB, RG, "missing-topic")
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "ResourceNotFound" } });
    }
    expect(calls).toHaveLength(1);
  });

  test("stateful outage window is fully absorbed by the retry budget", async () => {
    const clock = manualClock();
    const api = new StatefulEventGrid({ clock: clock.now, validTokens: ["t1"] });
    api.domains.set(DOMAIN, { location: "westus2" });
    api.scheduleOutage(2);
    const auth = client(api.fetch, { getAuthHeader: () => "Bearer t1", maxRetries: 2 });
    const domain = await auth.domainsGet(SUB, RG, DOMAIN);
    expect(domain.name).toBe(DOMAIN);
    expect(api.calls).toHaveLength(3);
  });
});

describe("chaos: AbortController timeouts and cancellation", () => {
  test("aborts a hung request via the per-attempt timeout", async () => {
    const hung: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("The operation was aborted")));
      });
    const error = await client(hung, { maxRetries: 0, timeoutMs: 10 }).topicTypesList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("abort");
    }
  });

  test("stops retrying once the caller signal is aborted mid-flight", async () => {
    const controller = new AbortController();
    let seen = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      seen += 1;
      if (seen === 1) {
        controller.abort();
        return Promise.resolve(json({ message: "transient" }, 503));
      }
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    };
    const error = await client(fetchImpl, { maxRetries: 5, baseDelayMs: 1 })
      .topicTypesList({ signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("aborted");
    }
    expect(seen).toBe(1);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await expect(client(fetch).topicTypesList({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const { fetch } = mockFetch(() => new Response('{"value":[{"name":"a"', { status: 200 }));
    await expect(client(fetch, { maxRetries: 0 }).topicTypesList()).rejects.toThrow("Malformed JSON response");
  });

  test("treats an HTML error page as text on a 500 and never as JSON", async () => {
    const { fetch } = mockFetch(
      () => new Response("<html>gateway error</html>", { status: 500, headers: { "Content-Type": "text/html" } })
    );
    const error = await client(fetch, { maxRetries: 0 }).topicTypesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>gateway error</html>");
    }
  });

  test("maps an empty 204 response to undefined for delete operations", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const c = client(fetch);
    await expect(c.topicsDelete(SUB, RG, TOPIC)).resolves.toBeUndefined();
    await expect(c.eventSubscriptionsDelete(`subscriptions/${SUB}`, "examplesubscription1")).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("keeps the MCP tool result JSON-safe for an empty 204 payload", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(client(fetch));
    const result = await server.callTool("topics_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: TOPIC,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"ok"}');
  });

  test("reports a malformed JSON payload as an MCP tool error", async () => {
    const { fetch } = mockFetch(() => new Response("{broken", { status: 200 }));
    const tools = createMcpTools(client(fetch, { maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "topic_types_list");
    if (!tool) {
      throw new Error("topic_types_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("shares one refresh between ten concurrent callers (single flight)", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all(Array.from({ length: 10 }, () => provider.get()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(provider.refreshCount).toBe(1);
  });

  test("serves the cached token after the refresh completes", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(() => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    expect(await provider.get()).toBe("token-1");
    expect(await provider.get()).toBe("token-1");
    expect(refreshes).toBe(1);
    expect(provider.cacheHitCount).toBe(1);
  });

  test("never lets a superseded refresh overwrite the newer token", async () => {
    const resolvers: ((token: string) => void)[] = [];
    const provider = new TokenProvider(
      () =>
        new Promise<string>((resolve) => {
          resolvers.push(resolve);
        })
    );
    const stale = provider.get();
    provider.invalidate();
    const fresh = provider.get();
    expect(resolvers).toHaveLength(2);
    resolvers[0]?.("stale-token");
    resolvers[1]?.("fresh-token");
    expect(await stale).toBe("stale-token");
    expect(await fresh).toBe("fresh-token");
    expect(provider.token).toBe("fresh-token");
    expect(await provider.get()).toBe("fresh-token");
  });

  test("cold-cache concurrent SDK calls perform exactly one token refresh", async () => {
    const clock = manualClock();
    const api = new StatefulEventGrid({ clock: clock.now, validTokens: [] });
    api.topics.set(TOPIC, { location: "westus2", provisioningState: "Succeeded" });
    api.domains.set(DOMAIN, { location: "westus2" });
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      const token = `rotated-${refreshes}`;
      api.issueToken(token);
      return token;
    });
    const auth = client(api.fetch, { getAuthHeader: () => bearer(provider), maxRetries: 0 });
    const results = await Promise.all([
      auth.topicsGet(SUB, RG, TOPIC),
      auth.topicsGet(SUB, RG, TOPIC),
      auth.domainsGet(SUB, RG, DOMAIN),
      auth.domainsGet(SUB, RG, DOMAIN),
    ]);
    expect(results.map((value) => value.name)).toEqual([TOPIC, TOPIC, DOMAIN, DOMAIN]);
    expect(refreshes).toBe(1);
    expect(provider.refreshCount).toBe(1);
  });

  test("invalidate after a 401 triggers exactly one new refresh", async () => {
    const clock = manualClock();
    const api = new StatefulEventGrid({ clock: clock.now, validTokens: ["expired"] });
    api.topics.set(TOPIC, { location: "westus2", provisioningState: "Succeeded" });
    let refreshes = 0;
    const provider = new TokenProvider(() => {
      refreshes += 1;
      if (refreshes === 1) {
        return "revoked-token";
      }
      const token = `rotated-${refreshes}`;
      api.issueToken(token);
      return token;
    });
    const auth = client(api.fetch, { getAuthHeader: () => bearer(provider), maxRetries: 0 });
    await expect(auth.topicsGet(SUB, RG, TOPIC)).rejects.toThrow("HTTP 401");
    expect(refreshes).toBe(1);
    provider.invalidate();
    const results = await Promise.all([auth.topicsGet(SUB, RG, TOPIC), auth.topicsGet(SUB, RG, TOPIC)]);
    expect(results.map((topic) => topic.name)).toEqual([TOPIC, TOPIC]);
    expect(refreshes).toBe(2);
  });

  test("propagates a failing token endpoint and allows a later retry", async () => {
    let attempts = 0;
    const provider = new TokenProvider(() => {
      attempts += 1;
      if (attempts === 1) {
        return Promise.reject(new Error("token endpoint unavailable"));
      }
      return "recovered-token";
    });
    await expect(provider.get()).rejects.toThrow("token endpoint unavailable");
    expect(await provider.get()).toBe("recovered-token");
    expect(attempts).toBe(2);
  });

  test("formats the Authorization header from the shared token", async () => {
    const provider = new TokenProvider(() => "abc123");
    expect(await provider.authorizationHeader()).toBe("Bearer abc123");
    const empty = new TokenProvider(() => undefined);
    expect(await empty.authorizationHeader()).toBeUndefined();
  });
});

describe("chaos: stateful CRUD and MCP wiring", () => {
  test("create, read, list and delete a topic against the stateful mock", async () => {
    const clock = manualClock();
    const api = new StatefulEventGrid({ clock: clock.now, validTokens: ["t1"] });
    const c = client(api.fetch, { getAuthHeader: () => "Bearer t1" });
    const created = await c.topicsCreateOrUpdate(SUB, RG, TOPIC, { location: "westus2" });
    expect(created.name).toBe(TOPIC);
    const fetched = await c.topicsGet(SUB, RG, TOPIC);
    expect(fetched.properties?.provisioningState).toBe("Succeeded");
    const listed = await c.topicsListByResourceGroup(SUB, RG);
    expect(listed.value?.map((topic) => topic.name)).toEqual([TOPIC]);
    await c.topicsDelete(SUB, RG, TOPIC);
    await expect(c.topicsGet(SUB, RG, TOPIC)).rejects.toThrow("HTTP 404");
  });

  test("MCP tools surface a 401 as an error carrying the status", async () => {
    const clock = manualClock();
    const api = new StatefulEventGrid({ clock: clock.now, validTokens: [] });
    api.topics.set(TOPIC, { location: "westus2", provisioningState: "Succeeded" });
    const server = createMcpServer(client(api.fetch, { maxRetries: 0 }));
    const result = await server.callTool("topics_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: TOPIC,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
  });
});
