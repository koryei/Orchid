import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike, type Site } from "../src/client";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const sampleSite: Site = { siteid: 9, name: "refresh.test" };

interface AuthRecorded {
  authorization: string | null;
  path: string;
}

function authFetch(
  acceptToken: string,
  delayMs = 0
): { fetch: FetchLike; calls: AuthRecorded[] } {
  const calls: AuthRecorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(String(input));
    const authorization = new Headers(init?.headers).get("Authorization");
    calls.push({ authorization, path: url.pathname });
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    if (authorization !== `Bearer ${acceptToken}`) {
      return json({ error: "expired" }, 401);
    }
    return json([sampleSite]);
  };
  return { fetch: fetchImpl, calls };
}

describe("OAuth refresh race", () => {
  test("eight concurrent 401s trigger exactly one refresh", async () => {
    let refreshCalls = 0;
    const { fetch } = authFetch("fresh-token", 2);
    const client = createClient({
      fetch,
      accessToken: "stale-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshAccessToken: async () => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh-token";
      },
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, (_value, index) => (index % 2 === 0 ? client.getSites() : client.getTags()))
    );
    expect(refreshCalls).toBe(1);
    expect(results).toHaveLength(8);
    for (const result of results) expect(result).toEqual([sampleSite]);
  });

  test("a refresh that rejects is surfaced and can be retried later", async () => {
    let refreshCalls = 0;
    let healthy = false;
    const { fetch } = authFetch("fresh-token");
    const client = createClient({
      fetch,
      accessToken: "stale-token",
      maxRetries: 1,
      baseDelayMs: 1,
      refreshAccessToken: async () => {
        refreshCalls += 1;
        if (!healthy) throw new Error("refresh endpoint down");
        return "fresh-token";
      },
    });
    await expect(client.getSites()).rejects.toThrow("refresh endpoint down");
    expect(refreshCalls).toBe(1);

    healthy = true;
    expect(await client.getSites()).toEqual([sampleSite]);
    expect(refreshCalls).toBe(2);
  });

  test("a synchronous refresher is also single-flighted", async () => {
    let refreshCalls = 0;
    const { fetch } = authFetch("fresh-token");
    const client = new OrchidClient({
      fetch,
      accessToken: "stale-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshAccessToken: () => {
        refreshCalls += 1;
        return "fresh-token";
      },
    });
    const settled = await Promise.all([client.getSites(), client.getTags(), client.getAudits()]);
    expect(refreshCalls).toBe(1);
    expect(settled).toHaveLength(3);
  });

  test("refreshes at most once per request", async () => {
    let refreshCalls = 0;
    const { fetch, calls } = authFetch("never-accepted");
    const client = new OrchidClient({
      fetch,
      accessToken: "stale-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshAccessToken: () => {
        refreshCalls += 1;
        return "still-stale";
      },
    });
    await expect(client.getSites()).rejects.toThrow("HTTP 401");
    expect(refreshCalls).toBe(1);
    expect(calls.length).toBeGreaterThanOrEqual(2);
  });

  test("new requests after a refresh use the refreshed token", async () => {
    let refreshCalls = 0;
    const { fetch, calls } = authFetch("fresh-token");
    const client = new OrchidClient({
      fetch,
      accessToken: "stale-token",
      maxRetries: 1,
      baseDelayMs: 1,
      refreshAccessToken: async () => {
        refreshCalls += 1;
        return "fresh-token";
      },
    });
    await client.getSites();
    await client.getTags();
    expect(refreshCalls).toBe(1);
    expect(calls[calls.length - 1]?.authorization).toBe("Bearer fresh-token");
  });

  test("an explicit Authorization header wins over the refreshed token", async () => {
    let refreshCalls = 0;
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization");
      seen.push(authorization);
      if (authorization === "Bearer pinned") return json([sampleSite]);
      return json({ error: "expired" }, 401);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      accessToken: "stale-token",
      headers: { Authorization: "Bearer pinned" },
      maxRetries: 1,
      baseDelayMs: 1,
      refreshAccessToken: () => {
        refreshCalls += 1;
        return "fresh-token";
      },
    });
    expect(await client.getSites()).toEqual([sampleSite]);
    expect(refreshCalls).toBe(0);
    expect(seen).toEqual(["Bearer pinned"]);
  });
});
