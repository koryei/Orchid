import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, call: number) => Response | Promise<Response>): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function hangingFetch(): { fetch: FetchLike; calls: () => number } {
  let count = 0;
  const fetchImpl: FetchLike = (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      count += 1;
      init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")));
    });
  return { fetch: fetchImpl, calls: () => count };
}

async function elapsedMs(run: () => Promise<unknown>): Promise<number> {
  const started = Date.now();
  await run().catch(() => undefined);
  return Date.now() - started;
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("honours Retry-After over the configured base delay", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0.01" }) : json({ OID: "c1" })
    );
    const client = new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 1000, maxRetries: 1 });
    const duration = await elapsedMs(() => client.getCounty("c1"));
    expect(calls).toHaveLength(2);
    expect(duration).toBeLessThan(900);
  });

  test("parses an HTTP-date Retry-After header and retries immediately when it is in the past", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": past }) : json({ OID: "c2" })
    );
    const client = new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 1000, maxRetries: 1 });
    const duration = await elapsedMs(() => client.getCounty("c2"));
    expect(calls).toHaveLength(2);
    expect(duration).toBeLessThan(900);
  });

  test("falls back to the exponential base delay for an unparsable Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "soon-ish" }) : json({ OID: "c3" })
    );
    const client = new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 40, maxRetries: 1 });
    const duration = await elapsedMs(() => client.getCounty("c3"));
    expect(calls).toHaveLength(2);
    expect(duration).toBeGreaterThanOrEqual(35);
  });

  test("surfaces ApiError with status 429 once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "rate limited" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 1, maxRetries: 2 });
    const error = await client.getCompany().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "rate limited" });
    }
    expect(calls).toHaveLength(3);
  });

  test("aborts a Retry-After backoff as soon as the caller signal fires", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => json({}, 429, { "Retry-After": "9999" }));
    const client = new OrchidClient({ fetch, shortName: "acme", maxRetries: 3 });
    const started = Date.now();
    const pending = client.getCompany({ signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
    expect(Date.now() - started).toBeLessThan(1000);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "bad gateway" }, 502) : json({ OID: "b1", Name: "Main" })
    );
    const client = new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBranch("b1")).resolves.toEqual({ OID: "b1", Name: "Main" });
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "unavailable" }, 503) : json({ Count: 0, Data: [] })
    );
    const client = new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCounties({ offset: 0, count: 5 })).resolves.toEqual({ Count: 0, Data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries a 504 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "gateway timeout" }, 504) : json({ ETag: "e1", OID: "p1" })
    );
    const client = new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPhoto("p1")).resolves.toEqual({ ETag: "e1", OID: "p1" });
    expect(calls).toHaveLength(2);
  });

  test("retries a mixed 429 then 502 outage before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, call) => {
      if (call === 1) return json({ message: "slow down" }, 429, { "Retry-After": "0" });
      if (call === 2) return json({ message: "bad gateway" }, 502);
      return json({ OID: "t1" });
    });
    const client = new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getTenancy("t1")).resolves.toEqual({ OID: "t1" });
    expect(calls).toHaveLength(3);
  });

  test("surfaces ApiError with status 502 after exhausting outage retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad gateway" }, 502));
    const client = new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProperty("p1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry when maxRetries is zero", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, shortName: "acme", maxRetries: 0 });
    await expect(client.getCompany()).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(1);
  });

  test("retries a network failure and then succeeds", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("socket hang up");
      }
      return json({ ShortName: "acme" });
    };
    const client = new OrchidClient({ fetch: fetchImpl, shortName: "acme", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCompany()).resolves.toEqual({ ShortName: "acme" });
    expect(attempts).toBe(2);
  });

  test("rethrows the original network error once retries are exhausted", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      throw new Error("dns lookup failed");
    };
    const client = new OrchidClient({ fetch: fetchImpl, shortName: "acme", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCompany()).rejects.toThrow("dns lookup failed");
    expect(attempts).toBe(3);
  });

  test("keeps query parameters and headers stable across retries", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "unavailable" }, 503) : json({ Count: 0, Data: [] })
    );
    const client = new OrchidClient({ fetch, shortName: "acme", apiKey: "k1", baseDelayMs: 1, maxRetries: 1 });
    await client.getAreas({ offset: 2, count: 7 });
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.pathname).toBe("/v2/tier1/acme/area/areas");
      expect(url.searchParams.get("offset")).toBe("2");
      expect(url.searchParams.get("count")).toBe("7");
      expect(call.headers.get("ApiKey")).toBe("k1");
    }
  });
});

describe("chaos: AbortController timeouts and caller cancellation", () => {
  test("times out a hung fetch, retries, then rejects", async () => {
    const hanging = hangingFetch();
    const client = new OrchidClient({
      fetch: hanging.fetch,
      shortName: "acme",
      timeoutMs: 5,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    await expect(client.getCompany()).rejects.toThrow("aborted by timeout");
    expect(hanging.calls()).toBe(2);
  });

  test("propagates caller aborts mid-flight as AbortError", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("socket closed")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, shortName: "acme", baseDelayMs: 5, maxRetries: 3 });
    const pending = client.getCompany({ signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("rejects pre-aborted signals without issuing a request", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, shortName: "acme" });
    await expect(client.getCompany({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{\"broken\":", { status: 200 }));
    const client = new OrchidClient({ fetch, shortName: "acme", maxRetries: 0 });
    const error = await client.getCompany().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
      expect(error.body).toBe("{\"broken\":");
    }
  });

  test("keeps a non-JSON error body as text", async () => {
    const { fetch } = mockFetch(() => new Response("Bad Gateway upstream", { status: 400 }));
    const client = new OrchidClient({ fetch, shortName: "acme", maxRetries: 0 });
    const error = await client.getCompany().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("Bad Gateway upstream");
    }
  });

  test("resolves an empty 204 response to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, shortName: "acme", maxRetries: 0 });
    await expect(client.downloadPhoto("p1")).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("resolves an empty 200 body to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, shortName: "acme", maxRetries: 0 });
    await expect(client.getCompany()).resolves.toBeUndefined();
  });

  test("encodes Basic authentication credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      shortName: "acme",
      basicAuth: { username: "user", password: "pass" },
    });
    await client.getCompany();
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic dXNlcjpwYXNz");
  });

  test("keeps concurrent requests for different paths isolated", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/company") ? json({ ShortName: "acme" }) : json({ OID: "a1" })
    );
    const client = createClient({ fetch, shortName: "acme" });
    const [company, area] = await Promise.all([client.getCompany(), client.getArea("a1")]);
    expect(company).toEqual({ ShortName: "acme" });
    expect(area).toEqual({ OID: "a1" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v2/tier1/acme/company",
      "/v2/tier1/acme/area/areas/a1",
    ]);
  });
});

describe("chaos: OAuth-style single-flight token refresh races", () => {
  test("shares one refresh across ten concurrent requests", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json({ ShortName: "acme" }));
    const client = new OrchidClient({
      fetch,
      shortName: "acme",
      apiKeyProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await Promise.all(Array.from({ length: 10 }, () => client.getCompany()));
    expect(refreshes).toBe(1);
  });

  test("does not cache a failed refresh and retries the provider on the next call", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json({ ShortName: "acme" }));
    const client = new OrchidClient({
      fetch,
      shortName: "acme",
      apiKeyProvider: async () => {
        refreshes += 1;
        if (refreshes === 1) {
          throw new Error("identity provider unavailable");
        }
        return "token-after-recovery";
      },
    });
    await expect(client.getCompany()).rejects.toThrow("API key refresh failed");
    await expect(client.getCompany()).resolves.toEqual({ ShortName: "acme" });
    expect(refreshes).toBe(2);
  });

  test("never retries a failed refresh inside the HTTP retry loop", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({}, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({
      fetch,
      shortName: "acme",
      maxRetries: 3,
      baseDelayMs: 1,
      apiKeyProvider: async () => {
        refreshes += 1;
        throw new Error("token endpoint exploded");
      },
    });
    await expect(client.getCompany()).rejects.toThrow("API key refresh failed");
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(0);
  });

  test("shares one refresh across concurrent 429 retries", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, call) =>
      call <= 2 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ShortName: "acme" })
    );
    const client = new OrchidClient({
      fetch,
      shortName: "acme",
      maxRetries: 2,
      baseDelayMs: 1,
      apiKeyProvider: async () => {
        refreshes += 1;
        return "shared-token";
      },
    });
    await Promise.all([client.getCompany(), client.getCompany()]);
    expect(refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("ApiKey") === "shared-token")).toBe(true);
  });

  test("invalidating mid-flight prevents a stale refresh from repopulating the cache", async () => {
    let refreshes = 0;
    const resolvers: ((key: string) => void)[] = [];
    const { fetch } = mockFetch(() => json({ ShortName: "acme" }));
    const client = new OrchidClient({
      fetch,
      shortName: "acme",
      apiKeyProvider: () =>
        new Promise<string>((resolve) => {
          refreshes += 1;
          resolvers.push(resolve);
        }),
    });
    const first = client.getCompany();
    client.invalidateApiKey();
    resolvers[0]?.("stale-token");
    await first;
    const second = client.getCompany();
    expect(refreshes).toBe(2);
    resolvers[1]?.("fresh-token");
    await second;
    const third = client.getCompany();
    expect(refreshes).toBe(2);
    await third;
  });
});

describe("chaos: MCP tool dispatch under failure", () => {
  test("retries a 429 inside an MCP tool and returns the payload", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ShortName: "acme" })
    );
    const server = createMcpServer(new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 1, maxRetries: 2 }));
    const result = await server.callTool("get_company", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"ShortName\":\"acme\"}");
    expect(calls).toHaveLength(2);
  });

  test("reports an exhausted 503 as a status-prefixed tool error", async () => {
    const { fetch } = mockFetch(() => json({ message: "unavailable" }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("list_areas", { offset: 0, count: 1 });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("serialises an empty 204 tool response as null", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch, shortName: "acme", maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "download_photo");
    if (!tool) {
      throw new Error("download_photo tool missing");
    }
    const result = await tool.handler({ photoID: "p1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("reports malformed JSON as a tool error", async () => {
    const { fetch } = mockFetch(() => new Response("<html>oops</html>", { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch, shortName: "acme", maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "get_branch");
    if (!tool) {
      throw new Error("get_branch tool missing");
    }
    const result = await tool.handler({ branchID: "b1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("accepts an omitted input object for a no-argument tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ ShortName: "acme" }));
    const server = createMcpServer(new OrchidClient({ fetch, shortName: "acme" }));
    const result = await server.callTool("get_company", undefined);
    expect(result.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });
});
