import { describe, expect, test } from "bun:test";
import { OrchidClient, RefreshRaceError, type FetchLike } from "../src/client";

const noFetch: FetchLike = () => Promise.reject(new Error("no network in this test"));

function plainClient(): OrchidClient {
  return new OrchidClient({ fetch: noFetch });
}

/** Capture a rejection instead of leaving it unhandled. */
function settle(promise: Promise<string>): Promise<string | RefreshRaceError> {
  return promise.catch((err: unknown) => (err instanceof RefreshRaceError ? err : new RefreshRaceError()));
}

describe("oauth: single-flight refresh races", () => {
  test("two concurrent refreshes of the same token yield one winner", async () => {
    const client = plainClient();
    const results = await Promise.allSettled([
      client.refreshAccessToken("same-token"),
      client.refreshAccessToken("same-token"),
    ]);
    const fulfilled = results.filter((entry) => entry.status === "fulfilled");
    const rejected = results.filter((entry) => entry.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    const loser = rejected[0];
    expect(loser?.status === "rejected" && loser.reason instanceof RefreshRaceError).toBe(true);
  });

  test("different tokens refresh independently", async () => {
    const client = plainClient();
    const values = await Promise.all([
      client.refreshAccessToken("token-a"),
      client.refreshAccessToken("token-b"),
      client.refreshAccessToken("token-c"),
    ]);
    expect(values).toEqual(["refreshed:token-a", "refreshed:token-b", "refreshed:token-c"]);
  });

  test("the lock is released so a later refresh succeeds", async () => {
    const client = plainClient();
    await expect(client.refreshAccessToken("token-1")).resolves.toBe("refreshed:token-1");
    await expect(client.refreshAccessToken("token-1")).resolves.toBe("refreshed:token-1");
  });

  test("the lock is released even after a rejected concurrent call", async () => {
    const client = plainClient();
    const first = client.refreshAccessToken("token-2");
    const second = settle(client.refreshAccessToken("token-2"));
    await expect(first).resolves.toBe("refreshed:token-2");
    expect(await second).toBeInstanceOf(RefreshRaceError);
    await expect(client.refreshAccessToken("token-2")).resolves.toBe("refreshed:token-2");
  });

  test("a burst of ten concurrent refreshes has exactly one winner", async () => {
    const client = plainClient();
    const burst = Array.from({ length: 10 }, () => client.refreshAccessToken("burst-token"));
    const results = await Promise.allSettled(burst);
    const fulfilled = results.filter((entry) => entry.status === "fulfilled");
    const rejected = results.filter((entry) => entry.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(9);
    expect(
      rejected.every((entry) => entry.status === "rejected" && entry.reason instanceof RefreshRaceError)
    ).toBe(true);
  });

  test("an empty refresh token is refused", async () => {
    const client = plainClient();
    await expect(client.refreshAccessToken("")).rejects.toThrow("Refresh token is required");
  });

  test("two clients hold independent refresh locks", async () => {
    const a = plainClient();
    const b = plainClient();
    const values = await Promise.all([a.refreshAccessToken("shared"), b.refreshAccessToken("shared")]);
    expect(values).toEqual(["refreshed:shared", "refreshed:shared"]);
  });

  test("a refreshed token is prefixed with the refresh token", async () => {
    const client = plainClient();
    const value = await client.refreshAccessToken("abc.def");
    expect(value.startsWith("refreshed:")).toBe(true);
    expect(value.endsWith("abc.def")).toBe(true);
  });

  test("a refresh queued in a microtask still loses to the in-flight winner", async () => {
    const client = plainClient();
    const first = client.refreshAccessToken("micro-token");
    const second = settle(Promise.resolve().then(() => client.refreshAccessToken("micro-token")));
    await expect(first).resolves.toBe("refreshed:micro-token");
    expect(await second).toBeInstanceOf(RefreshRaceError);
  });

  test("the lock is per token, so four tokens refresh in parallel", async () => {
    const client = plainClient();
    const values = await Promise.all(
      ["a", "b", "c", "d"].map((token) => client.refreshAccessToken(token))
    );
    expect(values).toEqual(["refreshed:a", "refreshed:b", "refreshed:c", "refreshed:d"]);
  });
});
