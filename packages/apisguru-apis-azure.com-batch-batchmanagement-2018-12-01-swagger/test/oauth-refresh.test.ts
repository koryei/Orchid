import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";

const TOKEN = "oauth-access-token";

function okFetch(): FetchLike {
  return async () => new Response(JSON.stringify({ value: [] }), { headers: { "Content-Type": "application/json" } });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("OAuth refresh races", () => {
  test("16 concurrent calls share exactly one single-flight refresh", async () => {
    let refreshes = 0;
    const client = createClient({
      fetch: okFetch(),
      token: async () => {
        refreshes += 1;
        await delay(10);
        return TOKEN;
      },
    });
    await Promise.all(Array.from({ length: 16 }, () => client.operationsList()));
    expect(refreshes).toBe(1);
  });

  test("a second wave after the first settles triggers a fresh refresh", async () => {
    let refreshes = 0;
    const client = createClient({
      fetch: okFetch(),
      token: async () => {
        refreshes += 1;
        await delay(5);
        return `${TOKEN}-${refreshes}`;
      },
    });
    await client.operationsList();
    await client.operationsList();
    expect(refreshes).toBe(2);
  });

  test("a rejected refresh is not cached, so the next call retries", async () => {
    let attempts = 0;
    const client = createClient({
      fetch: okFetch(),
      token: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("AADSTS700016: refresh failed");
        }
        return TOKEN;
      },
    });
    await expect(client.operationsList()).rejects.toThrow("refresh failed");
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("all concurrent callers observe the same rejected refresh", async () => {
    let attempts = 0;
    const client = createClient({
      fetch: okFetch(),
      token: async () => {
        attempts += 1;
        await delay(5);
        throw new Error("refresh exploded");
      },
    });
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => client.operationsList()));
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  test("a synchronous token supplier is still collapsed for concurrent calls", async () => {
    let calls = 0;
    const client = createClient({
      fetch: okFetch(),
      token: () => {
        calls += 1;
        return TOKEN;
      },
    });
    await Promise.all(Array.from({ length: 6 }, () => client.operationsList()));
    expect(calls).toBe(1);
  });

  test("concurrent callers all send the same bearer header", async () => {
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      await delay(2);
      return new Response("{}", { headers: { "Content-Type": "application/json" } });
    };
    const client = createClient({ fetch: fetchImpl, token: async () => TOKEN });
    await Promise.all(Array.from({ length: 4 }, () => client.operationsList()));
    expect(seen).toEqual([`Bearer ${TOKEN}`, `Bearer ${TOKEN}`, `Bearer ${TOKEN}`, `Bearer ${TOKEN}`]);
  });

  test("a supplier returning undefined sends no Authorization header", async () => {
    const headers: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      headers.push(new Headers(init?.headers).get("Authorization"));
      return new Response("{}");
    };
    const client = createClient({ fetch: fetchImpl, token: async () => undefined });
    await client.operationsList();
    expect(headers).toEqual([null]);
  });

  test("a static string token is used verbatim without a refresh", async () => {
    const headers: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      headers.push(new Headers(init?.headers).get("Authorization"));
      return new Response("{}");
    };
    const client = new OrchidClient({ fetch: fetchImpl, token: TOKEN });
    await client.operationsList();
    await client.operationsList();
    expect(headers).toEqual([`Bearer ${TOKEN}`, `Bearer ${TOKEN}`]);
  });

  test("a refresh is not repeated for every retry of one call", async () => {
    let refreshes = 0;
    let failures = 0;
    const fetchImpl: FetchLike = async () => {
      failures += 1;
      return failures < 3
        ? new Response(null, { status: 503 })
        : new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
    };
    const client = createClient({
      fetch: fetchImpl,
      baseDelayMs: 1,
      token: async () => {
        refreshes += 1;
        return TOKEN;
      },
    });
    await expect(client.operationsList()).resolves.toBeDefined();
    expect(failures).toBe(3);
    expect(refreshes).toBe(1);
  });

  test("a supplier resolving undefined keeps every request unauthenticated", async () => {
    const headers: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      headers.push(new Headers(init?.headers).get("Authorization"));
      return new Response("{}");
    };
    const client = createClient({ fetch: fetchImpl, token: () => undefined });
    await client.operationsList();
    await client.operationsList();
    expect(headers).toEqual([null, null]);
  });
});
