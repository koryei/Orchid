import { describe, expect, test } from "bun:test";
import { ApiError, NetworkManagementClient, type VirtualNetworkGatewayListResult } from "../src/client";
import {
  createChaosServer,
  empty,
  hang,
  networkError,
  ok,
  raw,
  status,
} from "./chaos-mock";

const SUB = "subid";
const RG = "rg1";

const GATEWAY_LIST: VirtualNetworkGatewayListResult = {
  value: [{ name: "vpngw", location: "centralus", properties: { vpnType: "RouteBased" } }],
};

function client(server: ReturnType<typeof createChaosServer>, overrides: Record<string, unknown> = {}): NetworkManagementClient {
  return new NetworkManagementClient({
    fetch: server.fetch,
    baseDelayMs: 1,
    maxRetries: 3,
    timeoutMs: 5_000,
    ...overrides,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    const server = createChaosServer([status(429, { message: "slow down" }, { "Retry-After": "0" }), ok(GATEWAY_LIST)]);
    const result = await client(server).listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result).toEqual(GATEWAY_LIST);
    expect(server.count()).toBe(2);
  });

  test("honours a numeric Retry-After delay before the retry", async () => {
    const server = createChaosServer([status(429, { message: "wait" }, { "Retry-After": "1" }), ok(GATEWAY_LIST)]);
    const started = Date.now();
    await client(server).listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(server.count()).toBe(2);
  });

  test("falls back to exponential backoff when Retry-After is absent", async () => {
    const server = createChaosServer([status(429), status(429), ok(GATEWAY_LIST)]);
    const result = await client(server, { baseDelayMs: 5 }).listVirtualNetworkGateways({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result.value?.[0]?.name).toBe("vpngw");
    expect(server.count()).toBe(3);
  });

  test("gives up with ApiError once the 429 retries are exhausted", async () => {
    const server = createChaosServer([status(429, { message: "rate limited" }, { "Retry-After": "0" })]);
    const error = await client(server, { maxRetries: 2 })
      .listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "rate limited" });
    }
    expect(server.count()).toBe(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 then succeeds", async () => {
    const server = createChaosServer([status(502), ok(GATEWAY_LIST)]);
    const result = await client(server).listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.value).toHaveLength(1);
    expect(server.count()).toBe(2);
  });

  test("retries 503 then 504 then succeeds", async () => {
    const server = createChaosServer([status(503), status(504), ok(GATEWAY_LIST)]);
    const result = await client(server).listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result).toEqual(GATEWAY_LIST);
    expect(server.count()).toBe(3);
  });

  test("surfaces the last 504 body after exhausting retries", async () => {
    const server = createChaosServer([status(504, { message: "gateway timeout" })]);
    const error = await client(server, { maxRetries: 1 })
      .listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toEqual({ message: "gateway timeout" });
    }
    expect(server.count()).toBe(2);
  });

  test("does not retry a 500 response", async () => {
    const server = createChaosServer([status(500, { message: "boom" })]);
    await expect(
      client(server).listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("HTTP 500");
    expect(server.count()).toBe(1);
  });

  test("retries a network failure and then succeeds", async () => {
    const server = createChaosServer([networkError("connection reset"), ok(GATEWAY_LIST)]);
    const result = await client(server).listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.value?.[0]?.name).toBe("vpngw");
    expect(server.count()).toBe(2);
  });

  test("rethrows the network failure after retries are exhausted", async () => {
    const server = createChaosServer([networkError("connection reset")]);
    await expect(
      client(server, { maxRetries: 1 }).listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("connection reset");
    expect(server.count()).toBe(2);
  });
});

describe("chaos: timeouts", () => {
  test("aborts a hanging request after timeoutMs", async () => {
    const server = createChaosServer([hang()]);
    const started = Date.now();
    await expect(
      client(server, { timeoutMs: 30, maxRetries: 0 }).listVirtualNetworkGateways({
        subscriptionId: SUB,
        resourceGroupName: RG,
      })
    ).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(server.count()).toBe(1);
  });

  test("retries a hang and then succeeds within the retry budget", async () => {
    const server = createChaosServer([hang(), ok(GATEWAY_LIST)]);
    const result = await client(server, { timeoutMs: 20, maxRetries: 1 }).listVirtualNetworkGateways({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result.value?.[0]?.name).toBe("vpngw");
    expect(server.count()).toBe(2);
  });

  test("a caller signal aborts before the timeout fires", async () => {
    const server = createChaosServer([hang()]);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 5);
    await expect(
      client(server, { timeoutMs: 5_000, maxRetries: 0 }).listVirtualNetworkGateways({
        subscriptionId: SUB,
        resourceGroupName: RG,
        signal: controller.signal,
      })
    ).rejects.toThrow();
    expect(server.count()).toBe(1);
  });
});

describe("chaos: malformed payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const server = createChaosServer([raw('{"value":[{"name":"vpngw"')]);
    await expect(
      client(server).listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("Malformed JSON response");
    expect(server.count()).toBe(1);
  });

  test("rejects an HTML error page served with status 200", async () => {
    const server = createChaosServer([raw("<html>gateway offline</html>")]);
    const error = await client(server)
      .listLocalNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(String(error.body)).toContain("gateway offline");
    }
  });

  test("keeps a malformed error body as redacted text on a 400", async () => {
    const server = createChaosServer([raw("{broken", 400)]);
    const error = await client(server)
      .listLocalNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("{broken");
    }
  });

  test("treats a whitespace-only 200 body as an empty result", async () => {
    const server = createChaosServer([raw("   \n ")]);
    const result = await client(server).resetVpnClientSharedKey({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpngw",
    });
    expect(result).toBeUndefined();
  });

  test("accepts an empty 204 body as undefined", async () => {
    const server = createChaosServer([empty(204)]);
    const result = await client(server).deleteVirtualNetworkGateway({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpngw",
    });
    expect(result).toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("accepts an empty 202 body for a long-running reset", async () => {
    const server = createChaosServer([empty(202)]);
    const result = await client(server).resetVirtualNetworkGateway({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpngw",
    });
    expect(result).toBeUndefined();
    expect(server.requests[0]?.url.pathname.endsWith("/reset")).toBe(true);
  });

  test("keeps api-version on every retried request", async () => {
    const server = createChaosServer([status(503), ok(GATEWAY_LIST)]);
    await client(server).listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    expect(server.query(0, "api-version")).toBe("2019-02-01");
    expect(server.query(1, "api-version")).toBe("2019-02-01");
  });
});
