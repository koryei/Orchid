import { describe, expect, test } from "bun:test";
import { SingleFlightTokenSource, type TokenSet } from "../src/auth";
import { InspectorClient } from "../src/client";
import { createResilientFetch } from "../src/resilience";
import { createChaosClient } from "../src/transport";
import { jsonResponse, startMock, textResponse } from "./support/mock-server";

const TARGET_ARN = "arn:aws:inspector:us-east-1:123456789012:target/0-abc";

function countingRefresher(ttlMs = 60_000): {
  refresher: () => Promise<TokenSet>;
  calls: () => number;
} {
  let calls = 0;
  return {
    refresher: async (): Promise<TokenSet> => {
      calls += 1;
      const n = calls;
      await new Promise((resolve) => {
        setTimeout(resolve, 5);
      });
      return { accessToken: `token-${n}`, expiresAt: Date.now() + ttlMs };
    },
    calls: () => calls,
  };
}

describe("oauth: single-flight refresh", () => {
  test("concurrent callers share exactly one refresh", async () => {
    const counter = countingRefresher();
    const source = new SingleFlightTokenSource(counter.refresher);
    const tokens = await Promise.all([
      source.getToken(),
      source.getToken(),
      source.getToken(),
      source.getToken(),
      source.getToken(),
    ]);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(counter.calls()).toBe(1);
    expect(source.refreshes).toBe(1);
  });

  test("a cached token is reused without refreshing", async () => {
    const counter = countingRefresher();
    const source = new SingleFlightTokenSource(counter.refresher);
    await source.getToken();
    await source.getToken();
    await source.getToken();
    expect(counter.calls()).toBe(1);
  });

  test("an expired token triggers exactly one new refresh", async () => {
    const counter = countingRefresher(10);
    const source = new SingleFlightTokenSource(counter.refresher, { skewMs: 0 });
    const first = await source.getToken();
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    const second = await source.getToken();
    expect(first).toBe("token-1");
    expect(second).toBe("token-2");
    expect(counter.calls()).toBe(2);
  });

  test("invalidate forces the next caller to refresh", async () => {
    const counter = countingRefresher();
    const source = new SingleFlightTokenSource(counter.refresher);
    await source.getToken();
    source.invalidate();
    await source.getToken();
    expect(counter.calls()).toBe(2);
  });

  test("a failed refresh is not cached and the next call retries", async () => {
    let attempts = 0;
    const source = new SingleFlightTokenSource(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("identity provider unavailable");
      }
      return { accessToken: "token-ok", expiresAt: Date.now() + 60_000 };
    });
    await expect(source.getToken()).rejects.toThrow(/unavailable/);
    await expect(source.getToken()).resolves.toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("waiters that arrive mid-refresh join the same promise", async () => {
    const counter = countingRefresher();
    const source = new SingleFlightTokenSource(counter.refresher);
    const leader = source.refresh();
    await new Promise((resolve) => {
      setTimeout(resolve, 1);
    });
    const follower = source.refresh();
    const [a, b] = await Promise.all([leader, follower]);
    expect(a.accessToken).toBe(b.accessToken);
    expect(counter.calls()).toBe(1);
  });
});

describe("oauth: transport integration", () => {
  test("a 401 refreshes the token once and replays the request", async () => {
    const counter = countingRefresher();
    let served = 0;
    const baseFetch = (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      served += 1;
      const auth = new Headers(init?.headers).get("Authorization");
      return Promise.resolve(
        auth === "Bearer token-1" ? textResponse("expired", 401) : jsonResponse({ valid: true })
      );
    };
    const { client } = createChaosClient({
      fetch: baseFetch as unknown as typeof globalThis.fetch,
      tokenRefresher: counter.refresher,
      maxRetries: 0,
    });

    const res = await client.describeCrossAccountAccessRole();

    expect(res.valid).toBe(true);
    expect(served).toBe(2);
    expect(counter.calls()).toBe(2);
  });

  test("createResilientFetch sets the Authorization header from the token source", async () => {
    const source = new SingleFlightTokenSource(async () => ({
      accessToken: "abc123",
      expiresAt: Date.now() + 60_000,
    }));
    const seen: { value: string | null } = { value: null };
    const baseFetch = (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      seen.value = new Headers(init?.headers).get("Authorization");
      return Promise.resolve(jsonResponse({}));
    };
    const fetchImpl = createResilientFetch(baseFetch as unknown as typeof globalThis.fetch, {
      tokenSource: source,
    });
    await fetchImpl("http://127.0.0.1/x");
    expect(seen.value).toBe("Bearer abc123");
  });

  test("createChaosClient talks to a live mock server", async () => {
    const server = startMock([() => jsonResponse({ valid: true, roleArn: "arn:aws:iam::1:role/x" })]);
    try {
      const { client } = createChaosClient({ baseUrl: server.baseUrl, maxRetries: 0 });
      const res = await client.describeCrossAccountAccessRole();
      expect(res.valid).toBe(true);
      expect(server.calls).toHaveLength(1);
    } finally {
      server.stop();
    }
  });

  test("InspectorClient still works with an injected fetch and no token source", async () => {
    const server = startMock([() => jsonResponse({ assessmentRunArn: "arn:run" })]);
    try {
      const client = new InspectorClient({ baseUrl: server.baseUrl });
      const res = await client.startAssessmentRun({ assessmentTemplateArn: TARGET_ARN });
      expect(res.assessmentRunArn).toBe("arn:run");
      expect(server.calls[0]?.authorization).toBeNull();
    } finally {
      server.stop();
    }
  });
});
