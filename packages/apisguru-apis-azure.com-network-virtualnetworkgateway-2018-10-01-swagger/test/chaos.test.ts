import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions, type VirtualNetworkGateway } from "../src/client";
import { delay, empty, json, serveMock, stopAllMocks } from "./mock-server";

afterAll(stopAllMocks);

const SUB_ID = "subid";
const RG = "rg1";
const GW = "vpngw";
const GW_PARAMS = { resourceGroupName: RG, virtualNetworkGatewayName: GW };
const GATEWAY: VirtualNetworkGateway = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworkGateways/${GW}`,
  name: GW,
  location: "centralus",
  properties: { gatewayType: "Vpn", vpnType: "RouteBased" },
};

/** Client bound to a running mock server. */
function clientFor(origin: string, fetchImpl: ClientOptions["fetch"], extra: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ fetch: fetchImpl, baseUrl: origin, subscriptionId: SUB_ID, ...extra });
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("honours a Retry-After header in seconds before retrying", async () => {
    const server = serveMock((_req, index) =>
      index === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "1" }) : json(GATEWAY)
    );
    const client = clientFor(server.origin, server.fetch, { maxRetries: 2 });
    const started = Date.now();
    const gateway = await client.getVirtualNetworkGateway(GW_PARAMS);
    const elapsed = Date.now() - started;
    expect(gateway.name).toBe(GW);
    expect(server.seen).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(950);
  });

  test("caps an absurd Retry-After so a hostile header cannot stall the client", async () => {
    const server = serveMock((_req, index) =>
      index === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "3600" }) : json(GATEWAY)
    );
    const client = clientFor(server.origin, server.fetch, { maxRetries: 1 });
    const started = Date.now();
    await client.getVirtualNetworkGateway(GW_PARAMS);
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(1900);
    expect(elapsed).toBeLessThan(4000);
  });

  test("falls back to linear backoff when Retry-After is missing or unparsable", async () => {
    const server = serveMock((_req, index) =>
      index < 3 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "soon" }) : json(GATEWAY)
    );
    const client = clientFor(server.origin, server.fetch, { maxRetries: 2, baseDelayMs: 25 });
    const started = Date.now();
    await client.getVirtualNetworkGateway(GW_PARAMS);
    expect(server.seen).toHaveLength(3);
    expect(Date.now() - started).toBeGreaterThanOrEqual(60);
  });

  test("surfaces the 429 ApiError once retries are exhausted", async () => {
    const server = serveMock(() => json({ error: { code: "TooManyRequests", message: "slow down" } }, 429));
    const client = clientFor(server.origin, server.fetch, { maxRetries: 2, baseDelayMs: 1 });
    const error = await client.getVirtualNetworkGateway(GW_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect((error.body as { error?: { code?: string } }).error?.code).toBe("TooManyRequests");
    }
    expect(server.seen).toHaveLength(3);
  });

  test("recovers when a stateful mock rate-limits only the first hit per path", async () => {
    const limited = new Set<string>();
    const server = serveMock((req) => {
      const url = new URL(req.url);
      if (!limited.has(url.pathname)) {
        limited.add(url.pathname);
        return json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" });
      }
      return json(GATEWAY);
    });
    const client = clientFor(server.origin, server.fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.getVirtualNetworkGateway(GW_PARAMS);
    await client.getVirtualNetworkGateway(GW_PARAMS);
    expect(server.seen).toHaveLength(3);
    expect(server.seen.filter((entry) => entry.path.endsWith(GW))).toHaveLength(3);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries 502 then succeeds", async () => {
    const server = serveMock((_req, index) =>
      index === 1 ? json({ error: { code: "BadGateway" } }, 502) : json(GATEWAY)
    );
    const client = clientFor(server.origin, server.fetch, { maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getVirtualNetworkGateway(GW_PARAMS)).resolves.toEqual(GATEWAY);
    expect(server.seen).toHaveLength(2);
  });

  test("walks through a 503/504/502 sequence before recovering", async () => {
    const statuses = [503, 504, 502];
    const server = serveMock((_req, index) => {
      const status = statuses[index - 1];
      return status === undefined ? json(GATEWAY) : json({ error: { code: String(status) } }, status);
    });
    const client = clientFor(server.origin, server.fetch, { maxRetries: 3, baseDelayMs: 1 });
    const gateway = await client.getVirtualNetworkGateway(GW_PARAMS);
    expect(gateway.name).toBe(GW);
    expect(server.seen).toHaveLength(4);
  });

  test("does not retry a 500 server error", async () => {
    const server = serveMock(() => json({ error: { code: "InternalServerError" } }, 500));
    const client = clientFor(server.origin, server.fetch, { maxRetries: 3, baseDelayMs: 1 });
    const error = await client.getVirtualNetworkGateway(GW_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
    expect(server.seen).toHaveLength(1);
  });

  test("retries a network-level failure raised by fetch", async () => {
    let attempts = 0;
    const fetchImpl = async (): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("fetch failed");
      }
      return json(GATEWAY);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      baseUrl: "https://management.azure.com",
      subscriptionId: SUB_ID,
      maxRetries: 2,
      baseDelayMs: 1,
    });
    await expect(client.getVirtualNetworkGateway(GW_PARAMS)).resolves.toEqual(GATEWAY);
    expect(attempts).toBe(2);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request at the per-attempt timeout", async () => {
    const server = serveMock(async () => {
      await delay(400);
      return json(GATEWAY);
    });
    const client = clientFor(server.origin, server.fetch, { timeoutMs: 25, maxRetries: 0 });
    const started = Date.now();
    const error = await client.getVirtualNetworkGateway(GW_PARAMS).catch((err: unknown) => err);
    const elapsed = Date.now() - started;
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(`${error.name} ${error.message}`.toLowerCase()).toContain("abort");
    }
    expect(elapsed).toBeLessThan(350);
    expect(server.seen).toHaveLength(1);
  });

  test("retries a timed-out attempt when retries remain", async () => {
    const server = serveMock(async () => {
      await delay(400);
      return json(GATEWAY);
    });
    const client = clientFor(server.origin, server.fetch, { timeoutMs: 20, maxRetries: 1, baseDelayMs: 1 });
    await client.getVirtualNetworkGateway(GW_PARAMS).catch(() => undefined);
    expect(server.seen).toHaveLength(2);
  });

  test("aborts an in-flight request from the caller signal and does not retry it", async () => {
    const server = serveMock(async () => {
      await delay(400);
      return json(GATEWAY);
    });
    const controller = new AbortController();
    const client = clientFor(server.origin, server.fetch, { maxRetries: 3, baseDelayMs: 1 });
    const pending = client.getVirtualNetworkGateway(GW_PARAMS, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
    expect(server.seen).toHaveLength(1);
  });

  test("refuses a request whose signal is already aborted", async () => {
    const server = serveMock(() => json(GATEWAY));
    const controller = new AbortController();
    controller.abort();
    const client = clientFor(server.origin, server.fetch, { maxRetries: 2 });
    await expect(client.getVirtualNetworkGateway(GW_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "Request aborted"
    );
    expect(server.seen).toHaveLength(0);
  });
});

describe("chaos: malformed and empty responses", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const server = serveMock(() => new Response('{"value": [1, 2', { status: 200 }));
    const client = clientFor(server.origin, server.fetch, { maxRetries: 0 });
    await expect(client.getVirtualNetworkGateway(GW_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("keeps malformed error bodies as text instead of throwing a parse error", async () => {
    const server = serveMock(() => new Response("<html>upstream exploded</html>", { status: 400 }));
    const client = clientFor(server.origin, server.fetch, { maxRetries: 0 });
    const error = await client.getVirtualNetworkGateway(GW_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>upstream exploded</html>");
    }
  });

  test("returns undefined for an empty 200 body", async () => {
    const server = serveMock(() => new Response("", { status: 200 }));
    const client = clientFor(server.origin, server.fetch, { maxRetries: 0 });
    await expect(client.getVirtualNetworkGateway(GW_PARAMS)).resolves.toBeUndefined();
  });

  test("handles a 204 No Content delete with an empty body", async () => {
    const server = serveMock(() => empty(204));
    const client = clientFor(server.origin, server.fetch, { maxRetries: 0 });
    await expect(client.deleteVirtualNetworkGateway(GW_PARAMS)).resolves.toBeUndefined();
    expect(server.seen[0]?.method).toBe("DELETE");
  });

  test("handles a 204 with an explicit zero content length", async () => {
    const server = serveMock(() => new Response(null, { status: 204, headers: { "Content-Length": "0" } }));
    const client = clientFor(server.origin, server.fetch, { maxRetries: 0 });
    await expect(client.resetVpnClientSharedKey(GW_PARAMS)).resolves.toBeUndefined();
  });

  test("parses a JSON string body returned by the VPN package operations", async () => {
    const server = serveMock(() => json("https://package.example/vpn.zip", 202));
    const client = clientFor(server.origin, server.fetch, { maxRetries: 0 });
    await expect(client.generateVpnProfile(GW_PARAMS, { authenticationMethod: "EAPTLS" })).resolves.toBe(
      "https://package.example/vpn.zip"
    );
  });
});
