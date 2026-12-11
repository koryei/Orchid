import { describe, expect, test } from "bun:test";
import { IxApiClient } from "../src/client";
import { RefreshMutex } from "../src/security";
import { delay, json, mockFetch } from "./chaos-helpers";

describe("chaos: OAuth refresh races", () => {
  test("32 concurrent refreshes collapse into exactly one token rotation", async () => {
    let rotations = 0;
    const { fetch, calls } = mockFetch(async () => {
      rotations += 1;
      await delay(5);
      return json({ access_token: `access-${rotations}`, refresh_token: `refresh-${rotations}` });
    });
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 32 }, () => client.refreshAccessToken("refresh-0"))
    );
    expect(calls).toHaveLength(1);
    expect(rotations).toBe(1);
    expect(results.every((token) => token.access_token === "access-1")).toBe(true);
  });

  test("a slow refresh blocks late callers from starting a second rotation", async () => {
    let rotations = 0;
    const { fetch, calls } = mockFetch(async () => {
      rotations += 1;
      await delay(15);
      return json({ access_token: `a${rotations}`, refresh_token: `r${rotations}` });
    });
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    const first = client.refreshAccessToken("r0");
    await delay(1);
    const second = client.refreshAccessToken("r0");
    await delay(1);
    const third = client.refreshAccessToken("r0");
    const tokens = await Promise.all([first, second, third]);
    expect(calls).toHaveLength(1);
    expect(tokens.map((token) => token.refresh_token)).toEqual(["r1", "r1", "r1"]);
  });

  test("the rotated access token is installed on the client for later requests", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/auth/refresh")
        ? json({ access_token: "rotated", refresh_token: "r2" })
        : json({ ok: true })
    );
    const client = new IxApiClient({ fetch, accessToken: "stale", maxRetries: 0 });
    const token = await client.refreshAccessToken("r1");
    expect(token.access_token).toBe("rotated");
    await client.accountsList();
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer rotated");
  });

  test("a failed refresh releases the mutex and the next caller retries", async () => {
    let attempts = 0;
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      attempts = call;
      return call === 1 ? json({ title: "invalid_grant" }, 400) : json({ access_token: "a", refresh_token: "r" });
    });
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    await expect(client.refreshAccessToken("expired")).rejects.toThrow("HTTP 400");
    const token = await client.refreshAccessToken("fresh");
    expect(token.access_token).toBe("a");
    expect(attempts).toBe(2);
    expect(calls).toHaveLength(2);
  });

  test("concurrent callers all see the same failure and no rotation leaks", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "invalid_client" }, 401));
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    const outcomes = await Promise.all(
      Array.from({ length: 6 }, () =>
        client.refreshAccessToken("bad").then(
          () => "resolved",
          (error: unknown) => (error instanceof Error ? error.name : "unknown")
        )
      )
    );
    expect(outcomes).toEqual(Array.from({ length: 6 }, () => "ApiError"));
    expect(calls).toHaveLength(1);
  });

  test("refreshes are serialised, not coalesced, once the previous one settled", async () => {
    let rotations = 0;
    const { fetch, calls } = mockFetch(() => {
      rotations += 1;
      return json({ access_token: `a${rotations}`, refresh_token: `r${rotations}` });
    });
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    await client.refreshAccessToken("r0");
    await client.refreshAccessToken("r1");
    expect(calls).toHaveLength(2);
    expect(rotations).toBe(2);
  });

  test("RefreshMutex reports one run for concurrent tasks and two after settling", async () => {
    const mutex = new RefreshMutex();
    let executions = 0;
    const task = async (): Promise<string> => {
      executions += 1;
      await delay(5);
      return "token";
    };
    const results = await Promise.all([mutex.run(task), mutex.run(task), mutex.run(task)]);
    expect(results).toEqual(["token", "token", "token"]);
    expect(mutex.runs).toBe(1);
    expect(executions).toBe(1);
    await mutex.run(task);
    expect(mutex.runs).toBe(2);
    expect(executions).toBe(2);
  });

  test("a refresh retried through a 503 rotation eventually succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ title: "maintenance" }, 503, { "Retry-After": "0" })
        : json({ access_token: "after-outage", refresh_token: "r9" })
    );
    const client = new IxApiClient({ fetch, maxRetries: 1, baseDelayMs: 1, maxRetryDelayMs: 5 });
    const token = await client.refreshAccessToken("r8");
    expect(token.access_token).toBe("after-outage");
    expect(calls).toHaveLength(2);
  });

  test("an aborted refresh does not wedge the mutex for later callers", async () => {
    const { fetch, calls } = mockFetch((_url, init, call) => {
      if (call === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("The operation was aborted.", "AbortError")),
            { once: true }
          );
        });
      }
      return json({ access_token: "recovered", refresh_token: "r1" });
    });
    const client = new IxApiClient({ fetch, timeoutMs: 30, maxRetries: 0 });
    await expect(client.refreshAccessToken("r0")).rejects.toThrow();
    const token = await client.refreshAccessToken("r0");
    expect(token.access_token).toBe("recovered");
    expect(calls).toHaveLength(2);
  });
});
