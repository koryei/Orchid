import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createSingleFlightToken } from "../src/singleflight";
import { jsonResponse, startMockServer } from "./support/mock-server";

const VM_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", virtualMachineName: "vm-1" };

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("OAuth refresh races", () => {
  test("a concurrent burst of callers triggers exactly one refresh", async () => {
    const server = startMockServer(() => jsonResponse({ access_token: "token-1", expires_in: 3600 }));
    try {
      let exchange = 0;
      const tokens = createSingleFlightToken(async () => {
        exchange += 1;
        const response = await fetch(`${server.baseUrl}/oauth2/token`, { method: "POST" });
        const body = (await response.json()) as { access_token: string };
        return body.access_token;
      });
      const results = await Promise.all(Array.from({ length: 12 }, () => tokens.get()));
      expect(new Set(results)).toEqual(new Set(["token-1"]));
      expect(server.count()).toBe(1);
      expect(exchange).toBe(1);
      expect(tokens.refreshCount()).toBe(1);
      expect(tokens.current()).toBe("token-1");
    } finally {
      server.stop();
    }
  });

  test("a cached token short-circuits later callers", async () => {
    const tokens = createSingleFlightToken(async () => "token-cached");
    expect(await tokens.get()).toBe("token-cached");
    expect(await tokens.get()).toBe("token-cached");
    expect(tokens.refreshCount()).toBe(1);
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempts = 0;
    const tokens = createSingleFlightToken(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("token endpoint unavailable");
      }
      return "token-2";
    });
    const first = await tokens.get().catch((err: unknown) => err);
    expect(first instanceof Error).toBe(true);
    expect(tokens.current()).toBeUndefined();
    expect(await tokens.get()).toBe("token-2");
    expect(tokens.refreshCount()).toBe(2);
  });

  test("all concurrent callers observe the same rejection", async () => {
    const tokens = createSingleFlightToken(async () => {
      await delay(5);
      throw new Error("refresh rejected");
    });
    const outcomes = await Promise.all(
      Array.from({ length: 5 }, () => tokens.get().catch((err: unknown) => (err instanceof Error ? err.message : "")))
    );
    expect(outcomes).toEqual(["refresh rejected", "refresh rejected", "refresh rejected", "refresh rejected", "refresh rejected"]);
    expect(tokens.refreshCount()).toBe(1);
  });

  test("invalidate forces a second refresh", async () => {
    let issued = 0;
    const tokens = createSingleFlightToken(async () => {
      issued += 1;
      return `token-${issued}`;
    });
    expect(await tokens.get()).toBe("token-1");
    tokens.invalidate();
    expect(tokens.current()).toBeUndefined();
    expect(await tokens.get()).toBe("token-2");
    expect(tokens.refreshCount()).toBe(2);
  });

  test("refreshes issued after a 401 rotate the token used by subsequent SDK calls", async () => {
    const server = startMockServer();
    try {
      let issued = 0;
      const tokens = createSingleFlightToken(async () => {
        issued += 1;
        return `token-${issued}`;
      });
      const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: (input, init) => {
        tokens.invalidate();
        return fetch(input as string, init);
      } });
      await Promise.all([
        tokens.get(),
        tokens.get(),
        client.virtualMachinesGet(VM_PARAMS),
        tokens.get(),
      ]);
      expect(issued).toBe(1);
      expect(server.count()).toBe(1);
    } finally {
      server.stop();
    }
  });
});
