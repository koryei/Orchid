import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { GATEWAY, GATEWAY_PARAMS, RG_PARAMS } from "./fixtures";
import { createChaos } from "./chaos-mock";

const FAST = { baseDelayMs: 1 } as const;

describe("429 rate limiting", () => {
  test("honours a Retry-After delay before retrying", async () => {
    const chaos = createChaos([
      { status: 429, body: { code: "TooManyRequests" }, headers: { "Retry-After": "1" } },
      { body: GATEWAY },
    ]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 1, baseDelayMs: 1 });
    const startedAt = performance.now();
    const gateway = await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(gateway.name).toBe(GATEWAY.name);
    expect(chaos.calls).toHaveLength(2);
    expect(performance.now() - startedAt).toBeGreaterThanOrEqual(900);
  });

  test("falls back to backoff when Retry-After is zero", async () => {
    const chaos = createChaos([
      { status: 429, body: { code: "TooManyRequests" }, headers: { "Retry-After": "0" } },
      { body: GATEWAY },
    ]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 1, ...FAST });
    await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(chaos.calls).toHaveLength(2);
  });

  test("falls back to backoff when Retry-After is an HTTP date", async () => {
    const chaos = createChaos([
      { status: 429, body: { code: "TooManyRequests" }, headers: { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" } },
      { body: GATEWAY },
    ]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 1, ...FAST });
    await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(chaos.calls).toHaveLength(2);
  });

  test("surfaces ApiError 429 once retries are exhausted", async () => {
    const chaos = createChaos([
      { status: 429, body: { code: "TooManyRequests", message: "slow down" }, headers: { "Retry-After": "0" } },
      { status: 429, body: { code: "TooManyRequests", message: "slow down" }, headers: { "Retry-After": "0" } },
      { status: 429, body: { code: "TooManyRequests", message: "slow down" }, headers: { "Retry-After": "0" } },
    ]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 2, ...FAST });
    const error = await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "slow down" });
    }
    expect(chaos.calls).toHaveLength(3);
  });

  test("replays the request body and method across a 429 retry", async () => {
    const chaos = createChaos([
      { status: 429, body: { code: "TooManyRequests" }, headers: { "Retry-After": "0" } },
      { status: 201, body: GATEWAY },
    ]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 1, ...FAST });
    await client.virtualNetworkGatewaysCreateOrUpdate(GATEWAY_PARAMS, GATEWAY);
    expect(chaos.calls.map((call) => call.method)).toEqual(["PUT", "PUT"]);
    expect(chaos.calls[0]?.body).toBe(chaos.calls[1]?.body ?? "");
    expect(chaos.calls[1]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("no retry is attempted when maxRetries is zero", async () => {
    const chaos = createChaos([{ status: 429, body: { code: "TooManyRequests" }, headers: { "Retry-After": "0" } }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 0, ...FAST });
    await expect(client.virtualNetworkGatewaysList(RG_PARAMS)).rejects.toThrow("HTTP 429");
    expect(chaos.calls).toHaveLength(1);
  });
});

describe("502/503/504 transient outages", () => {
  test("retries a 502 and then succeeds", async () => {
    const chaos = createChaos([{ status: 502, body: { code: "BadGateway" } }, { body: GATEWAY }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 1, ...FAST });
    const gateway = await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(gateway.name).toBe(GATEWAY.name);
    expect(chaos.calls).toHaveLength(2);
  });

  test("retries a 503 twice and then succeeds", async () => {
    const chaos = createChaos([
      { status: 503, body: { code: "ServiceUnavailable" } },
      { status: 503, body: { code: "ServiceUnavailable" } },
      { body: GATEWAY },
    ]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 2, ...FAST });
    await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(chaos.calls).toHaveLength(3);
  });

  test("walks through a full 502, 503, 504 sequence", async () => {
    const chaos = createChaos([
      { status: 502, body: { code: "BadGateway" } },
      { status: 503, body: { code: "ServiceUnavailable" } },
      { status: 504, body: { code: "GatewayTimeout" } },
      { body: GATEWAY },
    ]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 3, ...FAST });
    await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(chaos.calls).toHaveLength(4);
  });

  test("surfaces ApiError 504 after the retry budget is spent", async () => {
    const chaos = createChaos([
      { status: 504, body: { code: "GatewayTimeout" } },
      { status: 504, body: { code: "GatewayTimeout" } },
    ]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 1, ...FAST });
    const error = await client.virtualNetworkGatewaysListConnections(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(chaos.calls).toHaveLength(2);
  });

  test("does not retry a 500 or a 400", async () => {
    const server = createChaos([{ status: 500, body: { code: "InternalServerError" } }]);
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 3, ...FAST });
    await expect(client.virtualNetworkGatewaysGet(GATEWAY_PARAMS)).rejects.toThrow("HTTP 500");
    expect(server.calls).toHaveLength(1);

    const bad = createChaos([{ status: 400, body: { code: "BadRequest", message: "invalid" } }]);
    const strict = new OrchidClient({ fetch: bad.fetch, maxRetries: 3, ...FAST });
    const error = await strict.virtualNetworkGatewaysGet(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toEqual({ code: "BadRequest", message: "invalid" });
    }
    expect(bad.calls).toHaveLength(1);
  });
});

describe("network level failures", () => {
  test("retries a transport error and then succeeds", async () => {
    const chaos = createChaos([{ networkError: "connection reset" }, { body: GATEWAY }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 1, ...FAST });
    const gateway = await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(gateway.name).toBe(GATEWAY.name);
    expect(chaos.calls).toHaveLength(2);
  });

  test("rethrows the transport error once retries are exhausted", async () => {
    const chaos = createChaos([{ networkError: "socket hang up" }, { networkError: "socket hang up" }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 1, ...FAST });
    await expect(client.virtualNetworkGatewaysGet(GATEWAY_PARAMS)).rejects.toThrow("socket hang up");
    expect(chaos.calls).toHaveLength(2);
  });

  test("MCP tools turn exhausted retries into an error result", async () => {
    const chaos = createChaos([
      { status: 503, body: { code: "ServiceUnavailable" } },
      { status: 503, body: { code: "ServiceUnavailable" } },
    ]);
    const server = createMcpServer(new OrchidClient({ fetch: chaos.fetch, maxRetries: 1, ...FAST }));
    const result = await server.callTool("virtual_network_gateways_get", GATEWAY_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP tools recover from a transient 503", async () => {
    const chaos = createChaos([{ status: 503, body: { code: "ServiceUnavailable" } }, { body: GATEWAY }]);
    const server = createMcpServer(new OrchidClient({ fetch: chaos.fetch, maxRetries: 1, ...FAST }));
    const result = await server.callTool("virtual_network_gateways_get", GATEWAY_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(GATEWAY.name);
  });
});
