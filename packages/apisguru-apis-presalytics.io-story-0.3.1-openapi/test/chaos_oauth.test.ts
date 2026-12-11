import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { TokenRefreshGuard } from "../src/hardened";
import { jsonResponse, startMockServer } from "./chaos_server";

const SECRET = "refresh_secret_value_123456";
const STORY_ID = "11111111-1111-4111-8111-111111111111";

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (reason: unknown) => void } {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("chaos: OAuth refresh races", () => {
  test("eight concurrent callers share a single refresh", async () => {
    const gate = deferred<string>();
    let calls = 0;
    const guard = new TokenRefreshGuard(async () => {
      calls += 1;
      return gate.promise;
    });
    const pending = Array.from({ length: 8 }, () => guard.getToken());
    expect(guard.pending).toBe(true);
    gate.resolve("token-1");
    const tokens = await Promise.all(pending);
    expect(tokens).toEqual(Array.from({ length: 8 }, () => "token-1"));
    expect(calls).toBe(1);
    expect(guard.pending).toBe(false);
  });

  test("a caller arriving after the refresh settled triggers a new refresh", async () => {
    let calls = 0;
    const guard = new TokenRefreshGuard(async () => {
      calls += 1;
      return `token-${calls}`;
    });
    await expect(guard.getToken()).resolves.toBe("token-1");
    await expect(guard.getToken()).resolves.toBe("token-2");
    expect(calls).toBe(2);
  });

  test("a rejected refresh releases the slot for the next caller", async () => {
    let calls = 0;
    const guard = new TokenRefreshGuard(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("refresh_token_invalid");
      }
      return "recovered";
    });
    const results = await Promise.allSettled([guard.getToken(), guard.getToken()]);
    expect(results.map((entry) => entry.status)).toEqual(["rejected", "rejected"]);
    expect(guard.pending).toBe(false);
    await expect(guard.getToken()).resolves.toBe("recovered");
    expect(calls).toBe(2);
  });

  test("refresh failures redact the client secret", async () => {
    const guard = new TokenRefreshGuard(async () => {
      throw new Error(`token endpoint rejected client_secret=${SECRET}`);
    }, SECRET);
    const error = await guard.getToken().catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(SECRET)).toBe(false);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("a refresh returning a CRLF token is refused and does not poison later calls", async () => {
    let calls = 0;
    const guard = new TokenRefreshGuard(async () => {
      calls += 1;
      return calls === 1 ? "bad\r\nX-Injected: 1" : "clean-token";
    });
    await expect(guard.getToken()).rejects.toThrow("Invalid CRLF sequence");
    expect(guard.pending).toBe(false);
    await expect(guard.getToken()).resolves.toBe("clean-token");
  });

  test("race: a refresh resolving mid-flight is not duplicated by late joiners", async () => {
    const first = deferred<string>();
    let calls = 0;
    const guard = new TokenRefreshGuard(async () => {
      calls += 1;
      if (calls === 1) {
        return first.promise;
      }
      return "second-token";
    });
    const early = [guard.getToken(), guard.getToken()];
    first.resolve("first-token");
    const lateJoiner = guard.getToken();
    const settled = await Promise.all([...early, lateJoiner]);
    expect(settled.slice(0, 2)).toEqual(["first-token", "first-token"]);
    expect(calls).toBeLessThanOrEqual(2);
  });

  test("the guard's token can authenticate a real request against the mock API", async () => {
    const mock = startMockServer((request) =>
      request.headers.get("authorization") === "Bearer fresh-token"
        ? jsonResponse({ id: STORY_ID })
        : jsonResponse({ detail: "unauthorized" }, 401)
    );
    try {
      const guard = new TokenRefreshGuard(async () => "fresh-token");
      const token = await guard.getToken();
      const client = new OrchidClient({ baseUrl: mock.baseUrl, token, maxRetries: 0 });
      await expect(client.getStory(STORY_ID)).resolves.toEqual({ id: STORY_ID });
      expect(mock.requests[0]?.authorization).toBe("Bearer fresh-token");
    } finally {
      mock.stop();
    }
  });

  test("a stale token is rejected by the server while the refreshed one succeeds", async () => {
    const mock = startMockServer((request) =>
      request.headers.get("authorization") === "Bearer rotated"
        ? jsonResponse({ id: STORY_ID })
        : jsonResponse({ detail: "token expired" }, 401)
    );
    try {
      let issued = 0;
      const guard = new TokenRefreshGuard(async () => {
        issued += 1;
        return issued === 1 ? "stale" : "rotated";
      });
      const stale = await guard.getToken();
      const staleClient = new OrchidClient({ baseUrl: mock.baseUrl, token: stale, maxRetries: 0 });
      await expect(staleClient.getStory(STORY_ID)).rejects.toThrow("HTTP 401");
      const fresh = await guard.getToken();
      const freshClient = new OrchidClient({ baseUrl: mock.baseUrl, token: fresh, maxRetries: 0 });
      await expect(freshClient.getStory(STORY_ID)).resolves.toEqual({ id: STORY_ID });
      expect(mock.requests).toHaveLength(2);
    } finally {
      mock.stop();
    }
  });
});
