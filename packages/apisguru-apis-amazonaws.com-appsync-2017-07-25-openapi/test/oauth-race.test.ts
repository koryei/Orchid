/**
 * Chaos suite part 2: OAuth token refresh races, single-flight de-duplication
 * and the retry/backoff primitives that the SDK relies on.
 */
import { describe, expect, test } from "bun:test";
import { AppSyncClient } from "../src/client";
import { SingleFlight, backoffDelay, parseRetryAfter } from "../src/resilience";
import { jsonResponse, startMock, textResponse } from "./mock-server";

const TOKEN_TTL_MS = 25;

interface TokenState {
  token: string;
  expiresAt: number;
  refreshes: number;
}

/**
 * Minimal OAuth-style token source: hands out a cached bearer token until it
 * expires, then refreshes exactly once even under concurrent demand.
 */
class TokenSource {
  private readonly state: TokenState = { token: "token-0", expiresAt: 0, refreshes: 0 };
  private readonly flight = new SingleFlight<string>();

  async get(): Promise<string> {
    if (Date.now() < this.state.expiresAt) {
      return this.state.token;
    }
    return this.flight.run(async () => {
      if (Date.now() < this.state.expiresAt) {
        return this.state.token;
      }
      await new Promise((resolve) => setTimeout(resolve, 5));
      this.state.refreshes += 1;
      this.state.token = `token-${this.state.refreshes}`;
      this.state.expiresAt = Date.now() + TOKEN_TTL_MS;
      return this.state.token;
    });
  }

  get refreshes(): number {
    return this.state.refreshes;
  }
}

describe("chaos: OAuth refresh races", () => {
  test("ten concurrent callers trigger exactly one refresh", async () => {
    const source = new TokenSource();
    const tokens = await Promise.all(Array.from({ length: 10 }, () => source.get()));

    expect(source.refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("a cached token is reused until it expires", async () => {
    const source = new TokenSource();
    const first = await source.get();
    const second = await source.get();

    expect(first).toBe(second);
    expect(source.refreshes).toBe(1);
  });

  test("an expired token refreshes again on the next caller", async () => {
    const source = new TokenSource();
    await source.get();
    await new Promise((resolve) => setTimeout(resolve, TOKEN_TTL_MS + 5));
    const refreshed = await source.get();

    expect(refreshed).toBe("token-2");
    expect(source.refreshes).toBe(2);
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    const flight = new SingleFlight<string>();
    let calls = 0;
    const failing = (): Promise<string> => {
      calls += 1;
      return Promise.reject(new Error("refresh failed"));
    };

    await expect(Promise.all([flight.run(failing), flight.run(failing)])).rejects.toThrow(
      /refresh failed/
    );
    expect(calls).toBe(1);

    const recovered = await flight.run(() => Promise.resolve("token-ok"));
    expect(recovered).toBe("token-ok");
    expect(calls).toBe(1);
  });

  test("single-flight exposes pending state while a refresh is in flight", async () => {
    const flight = new SingleFlight<number>();
    let release: (value: number) => void = () => undefined;
    const gate = new Promise<number>((resolve) => {
      release = resolve;
    });
    const running = flight.run(() => gate);

    expect(flight.pending).toBe(true);
    release(7);
    expect(await running).toBe(7);
    expect(flight.pending).toBe(false);
  });

  test("token refresh races do not leak stale tokens into concurrent SDK calls", async () => {
    const server = startMock((request) => {
      const authorization = request.headers.get("Authorization") ?? "";
      if (authorization === "Bearer token-0") {
        return jsonResponse({ message: "token expired" }, 401);
      }
      return jsonResponse({ graphqlApi: { apiId: "abc" }, authorization });
    });
    try {
      const source = new TokenSource();
      const client = new AppSyncClient({ baseUrl: server.origin, maxRetries: 1 });

      const run = async (): Promise<string> => {
        const token = await source.get();
        const res = await client.getGraphqlApi("abc", {
          headers: { Authorization: `Bearer ${token}` },
        });
        return String(res.authorization);
      };

      const results = await Promise.all([run(), run(), run(), run()]);
      expect(source.refreshes).toBe(1);
      for (const authorization of results) {
        expect(authorization).toBe("Bearer token-1");
      }
    } finally {
      server.stop();
    }
  });

  test("a 401 is surfaced without being retried", async () => {
    const server = startMock(() => jsonResponse({ message: "unauthorized" }, 401));
    try {
      const client = new AppSyncClient({ baseUrl: server.origin, maxRetries: 3 });
      await expect(client.getGraphqlApi("abc")).rejects.toThrow(/HTTP 401/);
      expect(server.requests).toHaveLength(1);
    } finally {
      server.stop();
    }
  });
});

describe("chaos: backoff primitives", () => {
  test("parseRetryAfter understands delta-seconds", () => {
    expect(parseRetryAfter("3")).toBe(3000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("0.5")).toBe(500);
  });

  test("parseRetryAfter understands HTTP-dates and rejects junk", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:27:58 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:00 GMT", now)).toBe(2000);
    expect(parseRetryAfter("soon")).toBeUndefined();
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("  ")).toBeUndefined();
  });

  test("backoffDelay honours Retry-After but caps hostile values", () => {
    expect(backoffDelay(0, 20, "0.1")).toBe(100);
    expect(backoffDelay(0, 20, "999999")).toBe(2000);
    expect(backoffDelay(3, 20, null)).toBe(160);
    expect(backoffDelay(10, 20, null)).toBe(2000);
    expect(backoffDelay(1, 20, "garbage")).toBe(40);
  });

  test("Retry-After is threaded from the response into the API error", async () => {
    const server = startMock(() => textResponse("nope", 429, { "Retry-After": "7" }));
    try {
      const client = new AppSyncClient({ baseUrl: server.origin, maxRetries: 0 });
      let retryAfter: string | null = null;
      try {
        await client.getGraphqlApi("abc");
      } catch (error) {
        retryAfter =
          error instanceof Error && "retryAfter" in error ? String(error.retryAfter) : null;
      }
      expect(retryAfter).toBe("7");
    } finally {
      server.stop();
    }
  });
});
