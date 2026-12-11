import { describe, expect, test } from "bun:test";
import { VirtualNetworkGatewayClient, type FetchLike } from "../src/client";

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const GW = "vpngw";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}

describe("chaos: per-call retry budget and backoff caps", () => {
  test("resets the retry budget for each independent call", async () => {
    let dispatches = 0;
    const fetchImpl: FetchLike = async () => {
      dispatches += 1;
      return dispatches % 2 === 1 ? json({ message: "unavailable" }, 503) : json({ value: [] });
    };
    const client = new VirtualNetworkGatewayClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listGateways(SUB, RG)).resolves.toEqual({ value: [] });
    await expect(client.listGateways(SUB, RG)).resolves.toEqual({ value: [] });
    expect(dispatches).toBe(4);
  });

  test("caps an excessive Retry-After at two seconds", async () => {
    let dispatches = 0;
    const fetchImpl: FetchLike = async () => {
      dispatches += 1;
      if (dispatches === 1) return json({ message: "slow down" }, 429, { "Retry-After": "3600" });
      return json({ value: [] });
    };
    const client = new VirtualNetworkGatewayClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    const started = performance.now();
    await expect(client.listGateways(SUB, RG)).resolves.toEqual({ value: [] });
    const elapsed = performance.now() - started;
    expect(dispatches).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(1_900);
    expect(elapsed).toBeLessThan(6_000);
  });

  test("recovers after consecutive 502 and 504 faults", async () => {
    const sequence = [502, 504];
    const fetchImpl: FetchLike = async () => {
      const status = sequence.shift();
      if (status !== undefined) return json({ message: "transient" }, status);
      return json({ name: GW });
    };
    const client = new VirtualNetworkGatewayClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getGateway(SUB, RG, GW)).resolves.toEqual({ name: GW });
    expect(sequence).toHaveLength(0);
  });

  test("treats a Retry-After of zero as the linear backoff fallback", async () => {
    let dispatches = 0;
    const fetchImpl: FetchLike = async () => {
      dispatches += 1;
      if (dispatches === 1) return json({ message: "slow down" }, 429, { "Retry-After": "0" });
      return json({ value: [] });
    };
    const client = new VirtualNetworkGatewayClient({ fetch: fetchImpl, baseDelayMs: 100, maxRetries: 1 });
    const started = performance.now();
    await expect(client.listGateways(SUB, RG)).resolves.toEqual({ value: [] });
    const elapsed = performance.now() - started;
    expect(dispatches).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(90);
    expect(elapsed).toBeLessThan(1_000);
  });
});
