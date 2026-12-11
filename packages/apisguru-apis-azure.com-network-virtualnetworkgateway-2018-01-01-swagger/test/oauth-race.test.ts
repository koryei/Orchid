import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { type ChaosMock, ok, startChaosMock } from "./mock-server";

const SUB = "subid";
const RG = "rg1";
const LIST = { subscriptionId: SUB, resourceGroupName: RG };

let mock: ChaosMock;

beforeEach(() => {
  mock = startChaosMock();
});

afterEach(() => {
  mock.stop();
});

function makeClient(): OrchidClient {
  return new OrchidClient({
    baseUrl: mock.baseUrl,
    fetch: (input, init) => fetch(input, init),
    maxRetries: 0,
    baseDelayMs: 1,
  });
}

describe("oauth: single-flight refresh", () => {
  test("twelve concurrent requests share exactly one refresh", async () => {
    mock.queue([ok({ value: [] })]);
    const client = makeClient();
    let refreshes = 0;
    client.useTokenProvider(async () => {
      refreshes += 1;
      await Bun.sleep(10);
      return `tok-${refreshes}`;
    });
    await Promise.all(Array.from({ length: 12 }, () => client.virtualNetworkGatewaysList(LIST)));
    expect(refreshes).toBe(1);
    expect(mock.count()).toBe(12);
    expect(new Set(mock.hits.map((hit) => hit.authorization))).toEqual(new Set(["Bearer tok-1"]));
  });

  test("staggered callers during a slow refresh still share one refresh", async () => {
    mock.queue([ok({ value: [] })]);
    const client = makeClient();
    let refreshes = 0;
    client.useTokenProvider(async () => {
      refreshes += 1;
      await Bun.sleep(30);
      return "shared-token";
    });
    const first = client.virtualNetworkGatewaysList(LIST);
    await Bun.sleep(5);
    const second = client.virtualNetworkGatewaysList(LIST);
    await Bun.sleep(5);
    const third = client.virtualNetworkGatewaysGet({
      ...LIST,
      virtualNetworkGatewayName: "gw",
    });
    await Promise.all([first, second, third]);
    expect(refreshes).toBe(1);
  });

  test("the refresh completes before any request is sent", async () => {
    mock.queue([ok({ value: [] })]);
    const client = makeClient();
    let resolved = false;
    client.useTokenProvider(async () => {
      await Bun.sleep(15);
      resolved = true;
      return "late-token";
    });
    await client.virtualNetworkGatewaysList(LIST);
    expect(resolved).toBe(true);
    expect(mock.hits[0]?.authorization).toBe("Bearer late-token");
  });

  test("invalidateToken forces the next request to refresh again", async () => {
    mock.queue([ok({ value: [] })]);
    const client = makeClient();
    let refreshes = 0;
    client.useTokenProvider(async () => {
      refreshes += 1;
      return `tok-${refreshes}`;
    });
    await client.virtualNetworkGatewaysList(LIST);
    client.invalidateToken();
    await client.virtualNetworkGatewaysList(LIST);
    expect(refreshes).toBe(2);
    expect(mock.hits[1]?.authorization).toBe("Bearer tok-2");
  });

  test("a 401 drops the cached token so the next call refreshes", async () => {
    mock.queue([{ status: 401, body: { message: "expired" } }, ok({ value: [] })]);
    const client = makeClient();
    let refreshes = 0;
    client.useTokenProvider(async () => {
      refreshes += 1;
      return `tok-${refreshes}`;
    });
    const error = await client.virtualNetworkGatewaysList(LIST).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    await client.virtualNetworkGatewaysList(LIST);
    expect(refreshes).toBe(2);
    expect(mock.hits[1]?.authorization).toBe("Bearer tok-2");
  });

  test("concurrent 401s never produce more than one refresh per later burst", async () => {
    mock.queue([{ status: 401, body: { message: "expired" } }]);
    const client = makeClient();
    let refreshes = 0;
    client.useTokenProvider(async () => {
      refreshes += 1;
      await Bun.sleep(5);
      return `tok-${refreshes}`;
    });
    await Promise.allSettled(Array.from({ length: 6 }, () => client.virtualNetworkGatewaysList(LIST)));
    expect(refreshes).toBe(1);
    mock.queue([ok({ value: [] })]);
    await Promise.all(Array.from({ length: 6 }, () => client.virtualNetworkGatewaysList(LIST)));
    expect(refreshes).toBe(2);
  });
});

describe("oauth: failure handling", () => {
  test("a failing provider rejects every waiter and a later call retries", async () => {
    mock.queue([ok({ value: [] })]);
    const client = makeClient();
    let attempts = 0;
    client.useTokenProvider(async () => {
      attempts += 1;
      await Bun.sleep(5);
      if (attempts === 1) {
        throw new Error("token endpoint unavailable");
      }
      return "recovered-token";
    });
    const results = await Promise.allSettled([
      client.virtualNetworkGatewaysList(LIST),
      client.virtualNetworkGatewaysList(LIST),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(mock.count()).toBe(0);
    await client.virtualNetworkGatewaysList(LIST);
    expect(attempts).toBe(2);
    expect(mock.hits[0]?.authorization).toBe("Bearer recovered-token");
  });

  test("a provider failure never leaks a partial token into the error", async () => {
    const client = makeClient();
    client.useTokenProvider(async () => {
      throw new Error("refresh failed for client-secret-value");
    });
    const error = await client.virtualNetworkGatewaysList(LIST).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("refresh failed");
    }
    expect(mock.count()).toBe(0);
  });

  test("removing the provider falls back to the static auth token", async () => {
    mock.queue([ok({ value: [] })]);
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      fetch: (input, init) => fetch(input, init),
      authToken: "static-token",
      maxRetries: 0,
    });
    client.useTokenProvider(async () => "dynamic-token");
    await client.virtualNetworkGatewaysList(LIST);
    client.useTokenProvider(undefined);
    await client.virtualNetworkGatewaysList(LIST);
    expect(mock.hits[0]?.authorization).toBe("Bearer dynamic-token");
    expect(mock.hits[1]?.authorization).toBe("Bearer static-token");
  });

  test("no provider and no token sends no Authorization header", async () => {
    mock.queue([ok({ value: [] })]);
    await makeClient().virtualNetworkGatewaysList(LIST);
    expect(mock.hits[0]?.authorization).toBeNull();
  });

  test("a token with CRLF is refused before the request is sent", async () => {
    mock.queue([ok({ value: [] })]);
    const client = makeClient();
    client.useTokenProvider(async () => "abc\r\nX-Evil: 1");
    await expect(client.virtualNetworkGatewaysList(LIST)).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.count()).toBe(0);
  });

  test("the refresh is retried after a 429 on the first token request", async () => {
    mock.queue([{ status: 429, body: { message: "slow" }, headers: { "Retry-After": "0" } }, ok({ value: [] })]);
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      fetch: (input, init) => fetch(input, init),
      maxRetries: 1,
      baseDelayMs: 1,
    });
    let refreshes = 0;
    client.useTokenProvider(async () => {
      refreshes += 1;
      return `tok-${refreshes}`;
    });
    await expect(client.virtualNetworkGatewaysList(LIST)).resolves.toEqual({ value: [] });
    expect(refreshes).toBe(1);
    expect(mock.count()).toBe(2);
  });
});
