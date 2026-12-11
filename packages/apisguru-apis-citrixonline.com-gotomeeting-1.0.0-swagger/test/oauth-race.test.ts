import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";

interface Deferred {
  readonly promise: Promise<string>;
  resolve(value: string): void;
  reject(error: Error): void;
}

function deferred(): Deferred {
  let resolve: (value: string) => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<string>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function counter(): { exchange: () => Promise<string>; calls: () => number } {
  let calls = 0;
  return {
    exchange: async (): Promise<string> => {
      calls += 1;
      return `token-${calls}`;
    },
    calls: (): number => calls,
  };
}

describe("chaos: OAuth refresh races", () => {
  test("20 concurrent callers share exactly one exchange", async () => {
    const gate = deferred();
    let exchanges = 0;
    const exchange = (): Promise<string> => {
      exchanges += 1;
      return gate.promise;
    };
    const sdk = new OrchidClient();
    const waiters = Array.from({ length: 20 }, () => sdk.refreshAccessToken(exchange));
    expect(exchanges).toBe(1);
    expect(sdk.pendingRefreshes).toBe(1);
    gate.resolve("fresh-token");
    const tokens = await Promise.all(waiters);
    expect(tokens.every((token) => token === "fresh-token")).toBe(true);
    expect(exchanges).toBe(1);
    expect(sdk.pendingRefreshes).toBe(0);
  });

  test("a failed exchange releases the lock for the next caller", async () => {
    const gate = deferred();
    const sdk = new OrchidClient();
    const failed = sdk.refreshAccessToken(() => gate.promise);
    expect(sdk.pendingRefreshes).toBe(1);
    gate.reject(new Error("refresh denied"));
    await expect(failed).rejects.toThrow("refresh denied");
    expect(sdk.pendingRefreshes).toBe(0);
    await expect(sdk.refreshAccessToken(async () => "recovered")).resolves.toBe("recovered");
  });

  test("callers arriving after completion start a new exchange", async () => {
    const tally = counter();
    const sdk = new OrchidClient();
    await expect(sdk.refreshAccessToken(tally.exchange)).resolves.toBe("token-1");
    await expect(sdk.refreshAccessToken(tally.exchange)).resolves.toBe("token-2");
    expect(tally.calls()).toBe(2);
  });

  test("a caller arriving mid-flight joins the running exchange", async () => {
    const gate = deferred();
    let exchanges = 0;
    const exchange = (): Promise<string> => {
      exchanges += 1;
      return gate.promise;
    };
    const sdk = new OrchidClient();
    const first = sdk.refreshAccessToken(exchange);
    await Promise.resolve();
    const second = sdk.refreshAccessToken(exchange);
    gate.resolve("shared");
    await expect(first).resolves.toBe("shared");
    await expect(second).resolves.toBe("shared");
    expect(exchanges).toBe(1);
  });

  test("the in-flight promise is cleared even when the exchange throws synchronously", async () => {
    const sdk = new OrchidClient();
    const boom = (): Promise<string> => {
      throw new Error("sync boom");
    };
    expect(() => sdk.refreshAccessToken(boom)).toThrow("sync boom");
    expect(sdk.pendingRefreshes).toBe(0);
    await expect(sdk.refreshAccessToken(async () => "after")).resolves.toBe("after");
  });

  test("independent clients never share a refresh lock", async () => {
    const first = new OrchidClient();
    const second = new OrchidClient();
    const gateA = deferred();
    const gateB = deferred();
    const refreshA = first.refreshAccessToken(() => gateA.promise);
    const refreshB = second.refreshAccessToken(() => gateB.promise);
    expect(first.pendingRefreshes).toBe(1);
    expect(second.pendingRefreshes).toBe(1);
    gateB.resolve("token-b");
    gateA.resolve("token-a");
    await expect(refreshA).resolves.toBe("token-a");
    await expect(refreshB).resolves.toBe("token-b");
  });

  test("a burst of 50 callers across interleaved microtasks still exchanges once", async () => {
    const tally = counter();
    const sdk = new OrchidClient();
    const burst = Array.from({ length: 50 }, async () => {
      await Promise.resolve();
      return sdk.refreshAccessToken(tally.exchange);
    });
    const tokens = await Promise.all(burst);
    expect(new Set(tokens).size).toBe(1);
    expect(tally.calls()).toBe(1);
  });
});
