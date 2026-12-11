import { describe, expect, test } from "bun:test";
import {
  ResilientClient,
  SingleFlightTokenProvider,
  createResilientClient,
  normalizeRetryAfter,
  parseRetryAfter,
  withTokenRefresh,
} from "../src/auth";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

interface Recorded {
  token: string | null;
  url: string;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function tokenAwareFetch(validToken: { value: string }): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const headers = new Headers(init?.headers);
    calls.push({ token: headers.get("token"), url: String(input) });
    if (headers.get("token") !== validToken.value) {
      return json({ message: "expired" }, 401);
    }
    return json({ creditBalance: 1 });
  };
  return { fetch: fetchImpl, calls };
}

describe("Retry-After parsing", () => {
  test("parses delta-seconds", () => {
    expect(parseRetryAfter("3")).toBe(3_000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("1.5")).toBe(1_500);
  });

  test("parses an HTTP-date relative to now", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:05 GMT", now)).toBe(5_000);
    expect(parseRetryAfter("Mon, 01 Jan 2023 00:00:00 GMT", now)).toBe(0);
  });

  test("rejects missing, empty, negative and unparseable values", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("   ")).toBeNull();
    expect(parseRetryAfter("-3")).toBeNull();
    expect(parseRetryAfter("soon-ish")).toBeNull();
  });

  test("normalizes an HTTP-date header into delta-seconds", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    const response = normalizeRetryAfter(
      json({ message: "slow" }, 429, { "Retry-After": "Mon, 01 Jan 2024 00:00:02 GMT" }),
      now
    );
    expect(response.headers.get("Retry-After")).toBe("2");
  });

  test("leaves numeric headers and non-retryable responses untouched", () => {
    const numeric = normalizeRetryAfter(json({}, 503, { "Retry-After": "4" }));
    expect(numeric.headers.get("Retry-After")).toBe("4");
    const unauthorized = normalizeRetryAfter(json({}, 401, { "Retry-After": "Mon, 01 Jan 2024 00:00:02 GMT" }));
    expect(unauthorized.headers.get("Retry-After")).toBe("Mon, 01 Jan 2024 00:00:02 GMT");
  });
});

describe("single-flight token refresh", () => {
  test("concurrent refreshes share one token request", async () => {
    let started = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      started += 1;
      await Bun.sleep(5);
      return `token-${started}`;
    }, "stale");
    const results = await Promise.all(Array.from({ length: 8 }, () => provider.refresh()));
    expect(started).toBe(1);
    expect(provider.refreshes).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(provider.token).toBe("token-1");
  });

  test("a later refresh runs again once the first settled", async () => {
    let counter = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      counter += 1;
      return `t-${counter}`;
    });
    await provider.refresh();
    await provider.refresh();
    expect(counter).toBe(2);
    expect(provider.token).toBe("t-2");
    expect(provider.pending).toBe(false);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let attempt = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("refresh outage");
      }
      return "recovered";
    });
    await expect(provider.refresh()).rejects.toThrow("refresh outage");
    expect(provider.failures).toBe(1);
    expect(provider.pending).toBe(false);
    await expect(provider.refresh()).resolves.toBe("recovered");
    expect(provider.token).toBe("recovered");
  });

  test("an empty refreshed token is rejected", async () => {
    const provider = new SingleFlightTokenProvider(async () => "");
    await expect(provider.refresh()).rejects.toThrow("empty token");
    expect(provider.token).toBeUndefined();
  });

  test("refreshing without a callback fails cleanly", async () => {
    const provider = new SingleFlightTokenProvider(undefined, "only");
    expect(provider.canRefresh).toBe(false);
    expect(provider.token).toBe("only");
    await expect(provider.refresh()).rejects.toThrow("No token refresh function configured");
  });
});

describe("401 driven refresh races", () => {
  test("a burst of 401s triggers exactly one refresh and every request succeeds", async () => {
    const valid = { value: "fresh-token" };
    const { fetch, calls } = tokenAwareFetch(valid);
    let refreshes = 0;
    const client = new ResilientClient({
      fetch,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => {
        refreshes += 1;
        await Bun.sleep(5);
        return valid.value;
      },
    });
    const results = await Promise.all(Array.from({ length: 6 }, () => client.getBalance()));
    expect(refreshes).toBe(1);
    expect(results).toHaveLength(6);
    expect(results.every((entry) => entry !== null)).toBe(true);
    expect(calls.filter((call) => call.token === "fresh-token").length).toBeGreaterThanOrEqual(6);
  });

  test("a 401 without a refresh callback surfaces ApiError", async () => {
    const { fetch } = tokenAwareFetch({ value: "fresh-token" });
    const client = new ResilientClient({ fetch, token: "stale-token", maxRetries: 0 });
    const error = await client.getBalance().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof ApiError ? error.status : 0).toBe(401);
  });

  test("refresh retries are bounded by maxAuthRetries", async () => {
    let refreshes = 0;
    const { fetch } = tokenAwareFetch({ value: "never-issued" });
    const client = new ResilientClient({
      fetch,
      token: "stale-token",
      maxRetries: 0,
      maxAuthRetries: 1,
      refreshToken: async () => {
        refreshes += 1;
        return `attempt-${refreshes}`;
      },
    });
    const error = await client.getBalance().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(refreshes).toBe(1);
  });

  test("withTokenRefresh swaps the token header on retry", async () => {
    const valid = { value: "v2" };
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      refreshes += 1;
      return valid.value;
    }, "v1");
    const seen: (string | null)[] = [];
    const inner: FetchLike = async (_input, init) => {
      const token = new Headers(init?.headers).get("token");
      seen.push(token);
      return token === valid.value ? json({ ok: true }) : json({ message: "expired" }, 401);
    };
    const wrapped = withTokenRefresh(inner, provider, 1);
    const response = await wrapped("https://example.test/x", { headers: { token: "v1" } });
    expect(response.status).toBe(200);
    expect(seen).toEqual(["v1", "v2"]);
    expect(refreshes).toBe(1);
  });

  test("createResilientClient wires the provider and the SDK together", async () => {
    const valid = { value: "final" };
    const { fetch } = tokenAwareFetch(valid);
    const client = createResilientClient({
      fetch,
      token: "expired",
      maxRetries: 0,
      refreshToken: async () => valid.value,
    });
    expect(client instanceof OrchidClient).toBe(true);
    expect(client.tokens.token).toBe("expired");
    await expect(client.getBalance()).resolves.toEqual({ creditBalance: 1 });
    expect(client.tokens.token).toBe("final");
    expect(client.tokens.refreshes).toBe(1);
  });

  test("concurrent refreshes never leak a stale token into a request", async () => {
    const valid = { value: "shared" };
    const { fetch, calls } = tokenAwareFetch(valid);
    const client = new ResilientClient({
      fetch,
      token: "old",
      maxRetries: 0,
      refreshToken: async () => {
        await Bun.sleep(2);
        return valid.value;
      },
    });
    await Promise.all([client.getBalance(), client.getBalance(), client.getBalance(), client.getBalance()]);
    const lastFour = calls.slice(-4);
    expect(lastFour.every((call) => call.token === "shared")).toBe(true);
  });
});
