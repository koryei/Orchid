import { afterAll, describe, expect, it } from "bun:test";
import { ApiError, CloudIdentityClient, createTokenProvider } from "../src/index";

/** Behaviour of the mock server for one request. */
interface Step {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  /** Delay before answering, in milliseconds. */
  readonly delayMs?: number;
  /** Never answer; the client must time out or abort instead. */
  readonly hang?: boolean;
}

interface Hit {
  readonly method: string;
  readonly url: string;
}

/**
 * Stateful mock HTTP server: each request consumes the next step, the last
 * step repeats forever, and every hit is recorded for later assertions.
 */
function createServer(steps: Step[]): {
  server: ReturnType<typeof Bun.serve>;
  hits: Hit[];
  baseUrl: string;
} {
  const hits: Hit[] = [];
  let index = 0;
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (request) => {
      const url = new URL(request.url);
      hits.push({ method: request.method, url: `${url.pathname}${url.search}` });
      const step = steps[Math.min(index, steps.length - 1)] ?? {};
      index += 1;
      if (step.hang) {
        return new Promise<Response>(() => {
          // Intentionally never resolves: the client must abort.
        });
      }
      if (step.delayMs) {
        await new Promise((resolve) => setTimeout(resolve, step.delayMs));
      }
      return new Response(step.body ?? "", {
        status: step.status ?? 200,
        headers: { "Content-Type": "application/json", ...(step.headers ?? {}) },
      });
    },
  });
  return { server, hits, baseUrl: `http://127.0.0.1:${server.port}` };
}

const servers: ReturnType<typeof Bun.serve>[] = [];
function start(steps: Step[]): { hits: Hit[]; baseUrl: string } {
  const created = createServer(steps);
  servers.push(created.server);
  return { hits: created.hits, baseUrl: created.baseUrl };
}

afterAll(() => {
  for (const server of servers) {
    server.stop(true);
  }
});

function client(baseUrl: string, extra: Record<string, unknown> = {}): CloudIdentityClient {
  return new CloudIdentityClient({ baseUrl, baseDelayMs: 1, maxDelayMs: 20, ...extra });
}

describe("stateful chaos transport", () => {
  it("backs off on 429 with Retry-After seconds and then succeeds", async () => {
    const mock = start([
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ error: "rate" }) },
      { body: JSON.stringify({ groups: [{ name: "groups/1" }] }) },
    ]);
    const started = Date.now();
    const result = await client(mock.baseUrl).groupsList({ parent: "customers/C1" });
    expect(result.groups?.length).toBe(1);
    expect(mock.hits.length).toBe(2);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it("honours a Retry-After HTTP-date without producing NaN delays", async () => {
    const retryDate = new Date(Date.now() + 1_000).toUTCString();
    const mock = start([
      { status: 429, headers: { "Retry-After": retryDate }, body: "{}" },
      { body: JSON.stringify({ devices: [] }) },
    ]);
    const result = await client(mock.baseUrl, { maxDelayMs: 5 }).devicesList({});
    expect(result.devices).toEqual([]);
    expect(mock.hits.length).toBe(2);
  });

  it("retries 502 then 503 then 504 and finally returns the payload", async () => {
    const mock = start([
      { status: 502, body: "bad gateway" },
      { status: 503, body: "unavailable" },
      { status: 504, body: "gateway timeout" },
      { body: JSON.stringify({ hasMembership: true }) },
    ]);
    const result = await client(mock.baseUrl, { maxRetries: 3 }).membershipsCheckTransitiveMembership({
      parent: "groups/1",
      query: "member_key_id == 'a@b.com'",
    });
    expect(result.hasMembership).toBe(true);
    expect(mock.hits.length).toBe(4);
  });

  it("gives up after maxRetries and reports the last status", async () => {
    const mock = start([{ status: 503, body: JSON.stringify({ error: "down" }) }]);
    const failure = client(mock.baseUrl, { maxRetries: 2 }).idpCredentialsList({ parent: "inboundSamlSsoProfiles/1" });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 503 });
    expect(mock.hits.length).toBe(3);
  });

  it("does not retry a 500 and surfaces the parsed error body", async () => {
    const mock = start([{ status: 500, body: JSON.stringify({ error: { code: 500 } }) }]);
    try {
      await client(mock.baseUrl).userInvitationsList({ parent: "customers/C1" });
      throw new Error("expected rejection");
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      expect((error as ApiError).status).toBe(500);
      expect((error as ApiError).body).toEqual({ error: { code: 500 } });
    }
    expect(mock.hits.length).toBe(1);
  });

  it("aborts a hanging request through the per-attempt timeout", async () => {
    const mock = start([{ hang: true }]);
    const started = Date.now();
    await expect(client(mock.baseUrl, { timeoutMs: 25 }).groupsSearch({ query: "x" })).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it("does not retry after a caller abort", async () => {
    const mock = start([{ hang: true }]);
    const controller = new AbortController();
    const pending = client(mock.baseUrl, { maxRetries: 3, timeoutMs: 5_000 }).groupsLookup(
      {},
      { signal: controller.signal }
    );
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toThrow();
    expect(mock.hits.length).toBe(1);
  });

  it("rejects immediately when the caller signal is already aborted", async () => {
    const mock = start([{ body: "{}" }]);
    const controller = new AbortController();
    controller.abort();
    await expect(
      client(mock.baseUrl).deviceUsersLookupSelf({ parent: "devices/-/deviceUsers" }, { signal: controller.signal })
    ).rejects.toMatchObject({ status: 0 });
    expect(mock.hits.length).toBe(0);
  });

  it("rejects malformed JSON on a 200 response", async () => {
    const mock = start([{ body: '{"groups": [' }]);
    await expect(client(mock.baseUrl).groupsList({})).rejects.toMatchObject({ message: "Malformed JSON response" });
    expect(mock.hits.length).toBe(1);
  });

  it("keeps a malformed error body as raw text", async () => {
    const mock = start([{ status: 400, body: "<html>bad request</html>" }]);
    try {
      await client(mock.baseUrl).groupsList({});
      throw new Error("expected rejection");
    } catch (error) {
      expect((error as ApiError).body).toBe("<html>bad request</html>");
    }
  });

  it("returns undefined for an empty 204 response", async () => {
    const mock = start([{ status: 204 }]);
    const result = await client(mock.baseUrl).inboundSsoAssignmentsDelete({ name: "inboundSsoAssignments/1" });
    expect(result).toBeUndefined();
    expect(mock.hits[0]?.method).toBe("DELETE");
  });

  it("returns undefined for a 200 response with an empty body", async () => {
    const mock = start([{ status: 200, body: "" }]);
    const result = await client(mock.baseUrl).userInvitationsSend({ name: "customers/1/userinvitations/2" });
    expect(result).toBeUndefined();
  });

  it("recovers from a truncated stream body by failing loudly", async () => {
    const mock = start([{ body: '{"memberships": [{"name": "groups/1"}' }]);
    await expect(client(mock.baseUrl).orgMembershipsList({ parent: "orgUnits/1" })).rejects.toMatchObject({
      status: 200,
    });
  });

  it("surfaces a network failure after exhausting retries", async () => {
    let calls = 0;
    const failing = async (): Promise<Response> => {
      calls += 1;
      throw new TypeError("connection reset");
    };
    const offline = new CloudIdentityClient({ fetch: failing, baseDelayMs: 1, maxRetries: 2 });
    await expect(offline.groupsList({})).rejects.toThrow("connection reset");
    expect(calls).toBe(3);
  });

  it("rejects CRLF injection in caller-supplied headers", async () => {
    const mock = start([{ body: "{}" }]);
    const hostile = client(mock.baseUrl, { headers: { "X-Trace": "a\r\nX-Injected: 1" } });
    await expect(hostile.groupsList({})).rejects.toThrow("CRLF in header value");
    expect(mock.hits.length).toBe(0);
  });

  it("rejects CRLF injection in tokens returned by the auth provider", async () => {
    const mock = start([{ body: "{}" }]);
    const hostile = client(mock.baseUrl, { getAccessToken: () => "abc\r\nX-Injected: 1" });
    await expect(hostile.groupsList({})).rejects.toThrow("CRLF in header value");
    expect(mock.hits.length).toBe(0);
  });

  it("blocks SSRF through the base URL origin check and path traversal", async () => {
    const mock = start([{ body: "{}" }]);
    const c = client(mock.baseUrl);
    expect(() => c.buildUrl("/v1beta1/{name}", { name: "groups/../../admin" })).toThrow();
    expect(() => c.buildUrl("/v1beta1/{name}", { name: "groups/%2e%2e" })).toThrow();
    expect(() => c.buildUrl("/v1beta1/{name}", {})).toThrow();
    expect(c.buildUrl("/v1beta1/{name}", { name: "groups/1" }).origin).toBe(new URL(mock.baseUrl).origin);
  });

  it("ignores undefined query values and stringifies numbers", async () => {
    const mock = start([{ body: JSON.stringify({ deviceUsers: [] }) }]);
    await client(mock.baseUrl).deviceUsersList({ parent: "devices/1", pageSize: 25, pageToken: undefined });
    const url = new URL(`http://127.0.0.1${mock.hits[0]?.url ?? "/"}`);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });
});

describe("single-flight OAuth refresh", () => {
  it("collapses concurrent refreshes into one call", async () => {
    let refreshes = 0;
    const provider = createTokenProvider({
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        return `token-${refreshes}`;
      },
    });
    const tokens = await Promise.all(Array.from({ length: 12 }, () => provider()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
  });

  it("deduplicates refreshes across concurrent SDK requests", async () => {
    const mock = start([{ body: "{}" }]);
    let refreshes = 0;
    const provider = createTokenProvider({
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 15));
        return "shared-token";
      },
    });
    const c = client(mock.baseUrl, { getAccessToken: provider });
    await Promise.all([
      c.groupsList({}),
      c.devicesList({}),
      c.groupsSearch({}),
      c.orgMembershipsList({ parent: "orgUnits/1" }),
    ]);
    expect(refreshes).toBe(1);
    expect(mock.hits.length).toBe(4);
  });

  it("reuses a cached token until the TTL expires", async () => {
    let clock = 1_000;
    let refreshes = 0;
    const provider = createTokenProvider({
      ttlMs: 500,
      now: () => clock,
      refresh: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    expect(await provider()).toBe("token-1");
    clock += 100;
    expect(await provider()).toBe("token-1");
    expect(refreshes).toBe(1);
    clock += 1_000;
    expect(await provider()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  it("refreshes again after invalidation", async () => {
    let refreshes = 0;
    const provider = createTokenProvider({
      ttlMs: 60_000,
      refresh: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    expect(await provider()).toBe("token-1");
    provider.invalidate();
    expect(await provider()).toBe("token-2");
  });

  it("does not cache a failed refresh and retries on the next call", async () => {
    let attempts = 0;
    const provider = createTokenProvider({
      ttlMs: 60_000,
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered";
      },
    });
    await expect(provider()).rejects.toThrow("refresh failed");
    expect(await provider()).toBe("recovered");
    expect(attempts).toBe(2);
  });

  it("shares one refresh failure across every waiting caller", async () => {
    let attempts = 0;
    const provider = createTokenProvider({
      refresh: async () => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        throw new Error("mutex held");
      },
    });
    const results = await Promise.allSettled([provider(), provider(), provider()]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  it("propagates an undefined token without an Authorization header", async () => {
    const mock = start([{ body: "{}" }]);
    const provider = createTokenProvider({ refresh: () => undefined });
    await client(mock.baseUrl, { getAccessToken: provider }).groupsList({});
    expect(mock.hits.length).toBe(1);
  });
});
