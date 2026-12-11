import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createTokenSource } from "../src/security";
import { startChaosServer } from "./mock-server";
import type { ChaosStep } from "./mock-server";

describe("chaos: OAuth refresh race", () => {
  test("concurrent callers share exactly one refresh", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all(Array.from({ length: 8 }, () => source.getToken()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("a refresh failure is not cached and the next caller retries", async () => {
    let attempts = 0;
    const source = createTokenSource(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh exploded");
      }
      return "token-ok";
    });
    await expect(source.getToken()).rejects.toThrow(/refresh exploded/);
    await expect(source.getToken()).resolves.toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("invalidate during an in-flight refresh prevents a stale token from winning", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      const mine = refreshes;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return `token-${mine}`;
    });
    const first = source.getToken();
    source.invalidate();
    const second = source.getToken();
    const [a, b] = await Promise.all([first, second]);
    expect(a).toBe("token-1");
    expect(b).toBe("token-2");
    expect(await source.getToken()).toBe("token-2");
  });

  test("a cached token is reused without another refresh", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    expect(await source.getToken()).toBe("token-1");
    expect(await source.getToken()).toBe("token-1");
    expect(refreshes).toBe(1);
  });

  test("the SDK sends the single-flight token on every retried attempt", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      return `tok-${refreshes}`;
    });
    const steps: ChaosStep[] = [{ status: 503, body: "{}" }, { body: JSON.stringify({ done: true }) }];
    const server = startChaosServer(steps);
    try {
      const client = new OrchidClient({ baseUrl: server.url, maxRetries: 1, baseDelayMs: 1, tokenSource: source });
      const op = await client.getOperation({ name: "projects/p/operations/op1" });
      expect(op.done).toBe(true);
      expect(refreshes).toBe(1);
      expect(server.requests.length).toBe(2);
      for (const request of server.requests) {
        expect(request.headers.authorization).toBe("Bearer tok-1");
      }
    } finally {
      server.close();
    }
  });

  test("an empty token from the provider is refused before any request", async () => {
    const source = createTokenSource(async () => "");
    const server = startChaosServer([{ body: "{}" }]);
    try {
      const client = new OrchidClient({ baseUrl: server.url, tokenSource: source, maxRetries: 0 });
      await expect(client.getOperation({ name: "projects/p/operations/op1" })).rejects.toThrow(/empty token/);
      expect(server.requests.length).toBe(0);
    } finally {
      server.close();
    }
  });
});
