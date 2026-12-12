import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

const BASE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  loadBalancerName: "lb",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("stateful mock server", () => {
  test("per-request state drives a full 429, 503, 200 recovery", async () => {
    const state = { hits: 0 };
    const fetchImpl: FetchLike = async () => {
      state.hits += 1;
      if (state.hits === 1) return json({}, 429);
      if (state.hits === 2) return json({}, 503);
      return json({ value: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual({ value: [] });
    expect(state.hits).toBe(3);
  });

  test("concurrent requests keep independent retry state", async () => {
    const seen = new Map<string, number>();
    const fetchImpl: FetchLike = async (input) => {
      const key = new URL(String(input)).pathname;
      const hits = (seen.get(key) ?? 0) + 1;
      seen.set(key, hits);
      if (hits === 1) return json({}, 503);
      return json({ value: [{ name: key }] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    const [a, b] = await Promise.all([client.probes.list(BASE), client.outboundRules.list(BASE)]);
    expect(a.value?.[0]?.name).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/probes"
    );
    expect(b.value?.[0]?.name).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/outboundRules"
    );
    expect(seen.size).toBe(2);
    expect([...seen.values()]).toEqual([2, 2]);
  });
});
