import { describe, expect, test } from "bun:test";
import { WorklinkClient } from "../src/client";
import { SingleFlightCredentials, UnsafeInputError } from "../src/security";
import { startChaosServer } from "./chaos-server";

const FLEET_ARN = "arn:aws:worklink:us-east-1:123456789012:fleet/abcdef0123456789";

function delayedRefresh(delayMs: number): { source: SingleFlightCredentials; count: () => number } {
  let refreshes = 0;
  const source = new SingleFlightCredentials(async () => {
    refreshes += 1;
    const issued = refreshes;
    await new Promise<void>((resolve) => {
      setTimeout(resolve, delayMs);
    });
    return `Bearer token-${issued}`;
  });
  return { source, count: () => refreshes };
}

describe("oauth refresh race: single flight", () => {
  test("twenty concurrent callers share exactly one refresh", async () => {
    const { source, count } = delayedRefresh(10);
    const tokens = await Promise.all(Array.from({ length: 20 }, () => source.get()));
    expect(count()).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(source.refreshCount).toBe(1);
  });

  test("callers arriving mid-flight join the in-flight refresh", async () => {
    const { source, count } = delayedRefresh(15);
    const first = source.get();
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 5);
    });
    const second = source.get();
    const third = source.get();
    expect(await first).toBe(await second);
    expect(await third).toBe("Bearer token-1");
    expect(count()).toBe(1);
  });

  test("a resolved token is cached for later callers", async () => {
    const { source, count } = delayedRefresh(1);
    const first = await source.get();
    const second = await source.get();
    expect(second).toBe(first);
    expect(count()).toBe(1);
  });

  test("invalidate forces exactly one new refresh", async () => {
    const { source, count } = delayedRefresh(1);
    const first = await source.get();
    source.invalidate();
    const second = await source.get();
    expect(second).toBe("Bearer token-2");
    expect(second).not.toBe(first);
    expect(count()).toBe(2);
  });

  test("invalidate during an in-flight refresh does not double refresh", async () => {
    const { source, count } = delayedRefresh(10);
    const pending = source.get();
    source.invalidate();
    const joined = source.get();
    expect(await pending).toBe(await joined);
    expect(count()).toBe(1);
  });

  test("a short TTL expires the cached token", async () => {
    let refreshes = 0;
    const source = new SingleFlightCredentials(async () => {
      refreshes += 1;
      return `Bearer short-${refreshes}`;
    }, 5);
    expect(await source.get()).toBe("Bearer short-1");
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 20);
    });
    expect(await source.get()).toBe("Bearer short-2");
    expect(refreshes).toBe(2);
  });

  test("a failed refresh rejects every waiter and caches nothing", async () => {
    let attempts = 0;
    const source = new SingleFlightCredentials(async () => {
      attempts += 1;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 5);
      });
      if (attempts === 1) {
        throw new Error("refresh exploded");
      }
      return "Bearer recovered";
    });
    const settled = await Promise.allSettled([source.get(), source.get(), source.get()]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(await source.get()).toBe("Bearer recovered");
    expect(attempts).toBe(2);
  });

  test("a refresh returning a CRLF token is refused", async () => {
    const source = new SingleFlightCredentials(async () => "Bearer a\r\nX-Injected: 1");
    await expect(source.get()).rejects.toBeInstanceOf(UnsafeInputError);
    await expect(source.get()).rejects.toBeInstanceOf(UnsafeInputError);
  });
});

describe("oauth refresh race: through the SDK", () => {
  test("a burst of concurrent SDK calls triggers one refresh", async () => {
    const server = startChaosServer([], { body: "{}" });
    try {
      const { source, count } = delayedRefresh(10);
      const client = new WorklinkClient({ baseUrl: server.baseUrl, credentials: source, maxRetries: 1 });
      await Promise.all(
        Array.from({ length: 12 }, (_, index) =>
          client.signOutUser({ FleetArn: FLEET_ARN, Username: `user-${index}` })
        )
      );
      expect(count()).toBe(1);
      expect(server.calls).toHaveLength(12);
      for (const call of server.calls) {
        expect(call.authorization).toBe("Bearer token-1");
      }
    } finally {
      server.stop();
    }
  });

  test("a retried request reuses the cached token instead of refreshing again", async () => {
    const server = startChaosServer(
      [{ status: 429, body: "{}", headers: { "Retry-After": "0" } }, { body: "{}" }],
      {}
    );
    try {
      const { source, count } = delayedRefresh(1);
      const client = new WorklinkClient({ baseUrl: server.baseUrl, credentials: source, maxRetries: 1 });
      await client.deleteFleet({ FleetArn: FLEET_ARN });
      expect(server.calls).toHaveLength(2);
      expect(count()).toBe(1);
    } finally {
      server.stop();
    }
  });

  test("a rejected refresh surfaces to the caller without touching the network", async () => {
    const server = startChaosServer([], { body: "{}" });
    try {
      const source = new SingleFlightCredentials(async () => {
        throw new Error("sts unavailable");
      });
      const client = new WorklinkClient({ baseUrl: server.baseUrl, credentials: source, maxRetries: 0 });
      await expect(client.deleteFleet({ FleetArn: FLEET_ARN })).rejects.toThrow(/sts unavailable/);
      expect(server.calls).toHaveLength(0);
    } finally {
      server.stop();
    }
  });

  test("after invalidation the next call sends the rotated token", async () => {
    const server = startChaosServer([], { body: "{}" });
    try {
      const { source, count } = delayedRefresh(1);
      const client = new WorklinkClient({ baseUrl: server.baseUrl, credentials: source });
      await client.deleteFleet({ FleetArn: FLEET_ARN });
      source.invalidate();
      await client.deleteFleet({ FleetArn: FLEET_ARN });
      expect(count()).toBe(2);
      expect(server.calls[0]?.authorization).toBe("Bearer token-1");
      expect(server.calls[1]?.authorization).toBe("Bearer token-2");
    } finally {
      server.stop();
    }
  });
});
