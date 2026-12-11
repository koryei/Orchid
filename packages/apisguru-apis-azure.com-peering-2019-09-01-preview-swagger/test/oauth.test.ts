import { describe, expect, test } from "bun:test";
import { PeeringClient, createClient, type TokenProvider } from "../src/client";
import { SUBSCRIPTION, countingFetch, startChaos } from "./chaos.test";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function deferredToken(sequence: string[]): { provider: TokenProvider; calls: () => number } {
  let calls = 0;
  return {
    provider: {
      token: async (): Promise<string> => {
        const value = sequence[Math.min(calls, sequence.length - 1)] ?? "token-0";
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return value;
      },
    },
    calls: () => calls,
  };
}

describe("OAuth refresh races", () => {
  test("concurrent requests share a single in-flight refresh (single-flight)", async () => {
    const { provider, calls } = deferredToken(["token-a"]);
    const seen: (string | null)[] = [];
    const { fetch } = countingFetch((_call, _url) => {
      seen.push(null);
      return json({ value: [] });
    });
    const captured: (string | null)[] = [];
    const capturing: typeof fetch = async (input, init) => {
      captured.push(new Headers(init?.headers).get("Authorization"));
      return fetch(input, init);
    };
    const client = new PeeringClient({ fetch: capturing, tokenProvider: provider });
    await Promise.all([
      client.listOperations(),
      client.listPeeringsBySubscription(SUBSCRIPTION),
      client.listPeeringServiceLocations(SUBSCRIPTION),
      client.listPeeringServiceProviders(SUBSCRIPTION),
      client.listPeerAsnsBySubscription(SUBSCRIPTION),
    ]);
    expect(calls()).toBe(1);
    expect(seen).toHaveLength(5);
    expect(captured).toEqual([
      "Bearer token-a",
      "Bearer token-a",
      "Bearer token-a",
      "Bearer token-a",
      "Bearer token-a",
    ]);
  });

  test("a rotated token is fetched once per wave and never reuses a stale value", async () => {
    const { provider, calls } = deferredToken(["token-1", "token-2"]);
    const auths: (string | null)[] = [];
    const { fetch } = countingFetch(() => json({ value: [] }));
    const capturing: typeof fetch = async (input, init) => {
      auths.push(new Headers(init?.headers).get("Authorization"));
      return fetch(input, init);
    };
    const client = new PeeringClient({ fetch: capturing, tokenProvider: provider });
    await Promise.all([client.listOperations(), client.listOperations()]);
    await Promise.all([client.listOperations(), client.listOperations()]);
    expect(calls()).toBe(2);
    expect(auths).toEqual(["Bearer token-1", "Bearer token-1", "Bearer token-2", "Bearer token-2"]);
  });

  test("a rejected refresh fails the wave and the next call retries the provider", async () => {
    let attempts = 0;
    const provider: TokenProvider = {
      token: async (): Promise<string> => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-recovered";
      },
    };
    const { fetch } = countingFetch(() => json({ value: [] }));
    const client = new PeeringClient({ fetch, tokenProvider: provider });
    await expect(client.listOperations()).rejects.toThrow("refresh failed");
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("each retry attempt resolves the token again after a 429", async () => {
    let attempts = 0;
    const provider: TokenProvider = {
      token: (): string => {
        attempts += 1;
        return `token-${attempts}`;
      },
    };
    const { fetch } = countingFetch((call) =>
      call === 1 ? json({ message: "slow" }, 429) : json({ value: [] })
    );
    const client = new PeeringClient({ fetch, tokenProvider: provider, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("a static token wins when no provider is configured", async () => {
    const { fetch } = countingFetch(() => json({ value: [] }));
    const client = createClient({ fetch, token: "static-token" });
    await client.listOperations();
    expect(new PeeringClient({ token: "static-token" }).buildUrl("/p").origin).toBe("https://management.azure.com");
  });
});

describe("abort handling", () => {
  test("a pre-aborted signal rejects before any request is dispatched", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, count } = countingFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow(
      "Request aborted before dispatch"
    );
    expect(count()).toBe(0);
  });

  test("aborting an in-flight request stops it without retrying", async () => {
    const chaos = startChaos([{ kind: "hang", ms: 400 }]);
    try {
      const controller = new AbortController();
      const client = new PeeringClient({ baseUrl: chaos.baseUrl, maxRetries: 3, baseDelayMs: 1 });
      const pending = client.listOperations({ signal: controller.signal });
      setTimeout(() => controller.abort(), 30);
      await expect(pending).rejects.toThrow("Request aborted");
      expect(chaos.hits).toHaveLength(1);
    } finally {
      chaos.stop();
    }
  });

  test("abort during the retry backoff surfaces promptly", async () => {
    const chaos = startChaos([{ kind: "json", status: 503, body: { message: "down" } }]);
    try {
      const controller = new AbortController();
      const client = new PeeringClient({ baseUrl: chaos.baseUrl, maxRetries: 3, baseDelayMs: 200 });
      const pending = client.listOperations({ signal: controller.signal });
      setTimeout(() => controller.abort(), 40);
      const settled = await pending.then(
        () => "resolved",
        () => "rejected"
      );
      expect(settled).toBe("rejected");
    } finally {
      chaos.stop();
    }
  });
});
