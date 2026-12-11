import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { parseRetryAfter } from "../src/auth";
import {
  chaosMock,
  empty,
  hang,
  json,
  malformed,
  rejection,
  statusOf,
  testClient,
  truncated,
  type ChaosMock,
} from "./chaos-mock";

const SUB = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const RG = "TestRG";

function elapsed(start: number): number {
  return Date.now() - start;
}

describe("chaos: rate limiting", () => {
  test("429 honours Retry-After seconds before retrying", async () => {
    const mock = chaosMock(({ call }) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const client = testClient(mock, { maxRetries: 2 });
    const result = await client.vpnSitesList();
    expect(result).toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
    expect(parseRetryAfter("1")).toBe(1000);
  });

  test("429 backoff actually waits for the Retry-After window", async () => {
    const mock = chaosMock(({ call }) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const client = testClient(mock, { maxRetries: 2 });
    await client.vpnSitesList();
    expect(mock.calls).toHaveLength(2);
    const gap = (mock.calls[1]?.at ?? 0) - (mock.calls[0]?.at ?? 0);
    expect(gap).toBeGreaterThanOrEqual(900);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const mock = chaosMock(({ call }) =>
      call <= 2 ? json({ message: "slow down" }, 429) : json({ value: [{ name: "site" }] })
    );
    const client = testClient(mock, { maxRetries: 3, baseDelayMs: 5 });
    const result = await client.vpnSitesList();
    expect(result.value).toHaveLength(1);
    expect(mock.calls).toHaveLength(3);
    const first = (mock.calls[1]?.at ?? 0) - (mock.calls[0]?.at ?? 0);
    const second = (mock.calls[2]?.at ?? 0) - (mock.calls[1]?.at ?? 0);
    expect(second).toBeGreaterThanOrEqual(first);
  });

  test("429 with a huge Retry-After is clamped by maxDelayMs", async () => {
    const mock = chaosMock(({ call }) => (call === 1 ? json({}, 429, { "Retry-After": "3600" }) : json({ value: [] })));
    const client = testClient(mock, { maxRetries: 1, maxDelayMs: 20 });
    const start = Date.now();
    const result = await client.vpnSitesList();
    expect(result).toEqual({ value: [] });
    expect(elapsed(start)).toBeLessThan(900);
  });

  test("429 Retry-After as an HTTP-date is parsed", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:28:00 GMT");
    const value = "Wed, 21 Oct 2015 07:28:30 GMT";
    expect(parseRetryAfter(value, now)).toBe(30_000);
    expect(parseRetryAfter("not-a-date", now)).toBeUndefined();
    expect(parseRetryAfter(null)).toBeUndefined();
  });

  test("exhausted 429 retries surface the last ApiError with body", async () => {
    const mock = chaosMock(() => json({ message: "slow down" }, 429, { "Retry-After": "0" }));
    const client = testClient(mock, { maxRetries: 2 });
    const error = await rejection(client.vpnSitesList());
    expect(statusOf(error)).toBe(429);
    if (error instanceof ApiError) expect(error.body).toEqual({ message: "slow down" });
    expect(mock.calls).toHaveLength(3);
  });
});

describe("chaos: transient outages", () => {
  test("502 then 503 then 504 then success", async () => {
    const statuses = [502, 503, 504];
    const mock = chaosMock(({ call }) =>
      call <= statuses.length ? json({ message: "outage" }, statuses[call - 1] ?? 503) : json({ value: [] })
    );
    const client = testClient(mock, { maxRetries: 3 });
    const result = await client.virtualHubsList();
    expect(result).toEqual({ value: [] });
    expect(mock.calls).toHaveLength(4);
  });

  test("503 with Retry-After header is retried and eventually fails", async () => {
    const mock = chaosMock(() => json({ message: "down" }, 503, { "Retry-After": "0" }));
    const client = testClient(mock, { maxRetries: 1 });
    const error = await rejection(client.virtualWansList());
    expect(statusOf(error)).toBe(503);
    expect(mock.calls).toHaveLength(2);
  });

  test("network failure is retried before succeeding", async () => {
    const mock = chaosMock(({ call }) => {
      if (call === 1) throw new Error("ECONNRESET");
      return json({ name: "hub1" });
    });
    const client = testClient(mock, { maxRetries: 2 });
    const hub = await client.virtualHubsGet(RG, "hub1");
    expect(hub.name).toBe("hub1");
    expect(mock.calls).toHaveLength(2);
  });

  test("network failure exhausts retries and rethrows the transport error", async () => {
    const mock = chaosMock(() => {
      throw new Error("ECONNRESET");
    });
    const client = testClient(mock, { maxRetries: 1 });
    const error = await rejection(client.vpnSitesList());
    expect(error instanceof Error && error.message).toBe("ECONNRESET");
    expect(mock.calls).toHaveLength(2);
  });

  test("4xx responses are never retried", async () => {
    for (const status of [400, 401, 403, 404, 409]) {
      const mock = chaosMock(() => json({ message: "client error" }, status));
      const client = testClient(mock, { maxRetries: 3 });
      const error = await rejection(client.vpnSitesList());
      expect(statusOf(error)).toBe(status);
      expect(mock.calls).toHaveLength(1);
    }
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("AbortController timeout aborts a hanging request", async () => {
    const mock = chaosMock(({ init }) => hang(init));
    const client = testClient(mock, { timeoutMs: 20, maxRetries: 0 });
    const start = Date.now();
    const error = await rejection(client.vpnSitesList());
    expect(error instanceof Error && /timed out/i.test(error.message)).toBe(true);
    expect(elapsed(start)).toBeLessThan(1000);
    expect(mock.aborted()).toBe(1);
  });

  test("timeouts are retried and can still succeed", async () => {
    const mock = chaosMock(({ call, init }) => (call === 1 ? hang(init) : json({ value: [] })));
    const client = testClient(mock, { timeoutMs: 20, maxRetries: 1 });
    const result = await client.vpnSitesList();
    expect(result).toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("caller signal aborts while waiting for a retry delay", async () => {
    const controller = new AbortController();
    const mock = chaosMock(() => json({}, 429, { "Retry-After": "5" }));
    const client = testClient(mock, { maxRetries: 3, maxDelayMs: 5_000 });
    const start = Date.now();
    const pending = client.vpnSitesList({ signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    const error = await rejection(pending);
    expect(error instanceof Error).toBe(true);
    expect(elapsed(start)).toBeLessThan(1_000);
    expect(mock.calls).toHaveLength(1);
  });

  test("an already aborted signal never performs a request", async () => {
    const mock = chaosMock(() => json({}));
    const client = testClient(mock);
    const controller = new AbortController();
    controller.abort(new Error("cancelled by caller"));
    const error = await rejection(client.vpnSitesList({ signal: controller.signal }));
    expect(error instanceof Error && error.message).toBe("cancelled by caller");
    expect(mock.calls).toHaveLength(0);
  });

  test("custom abort reason is propagated", async () => {
    const mock = chaosMock(({ init }) => hang(init));
    const client = testClient(mock, { maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.vpnSitesList({ signal: controller.signal });
    setTimeout(() => controller.abort(new Error("tenant revoked")), 5);
    const error = await rejection(pending);
    expect(error instanceof Error && /tenant revoked/.test(error.message)).toBe(true);
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a 200 response is an ApiError", async () => {
    const mock = chaosMock(() => malformed());
    const client = testClient(mock, { maxRetries: 0 });
    const error = await rejection(client.vpnSitesList());
    expect(error instanceof ApiError && error.message).toBe("Malformed JSON response");
    expect(statusOf(error)).toBe(200);
  });

  test("malformed JSON error body is returned verbatim as text", async () => {
    const mock = chaosMock(() => malformed(500));
    const client = testClient(mock, { maxRetries: 0 });
    const error = await rejection(client.vpnSitesList());
    expect(statusOf(error)).toBe(500);
    if (error instanceof ApiError) expect(error.body).toBe('{"value": [');
  });

  test("truncated streamed chunk is rejected", async () => {
    const mock = chaosMock(() => truncated());
    const client = testClient(mock, { maxRetries: 0 });
    const error = await rejection(client.vpnSitesList());
    expect(error instanceof ApiError && error.message).toBe("Malformed JSON response");
  });

  test("empty 204 responses resolve to undefined for delete", async () => {
    const mock = chaosMock(() => empty());
    const client = testClient(mock);
    await expect(client.vpnSitesDelete(RG, "site1")).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("empty 200 responses resolve to undefined", async () => {
    const mock = chaosMock(() => empty(200));
    const client = testClient(mock);
    await expect(client.virtualWansDelete(RG, "wan1")).resolves.toBeUndefined();
  });

  test("202 Accepted long-running operation returns its body", async () => {
    const mock = chaosMock(() => json({ provisioningState: "Succeeded" }, 202));
    const client = testClient(mock);
    const result: unknown = await client.vpnGatewaysCreateOrUpdate(RG, "gw1", { location: "West US" });
    expect(result).toEqual({ provisioningState: "Succeeded" });
  });
});

describe("chaos: stateful mock", () => {
  test("the mock mutates state across requests", async () => {
    const store = new Map<string, { name: string }>();
    const mock: ChaosMock = chaosMock(({ url, init }) => {
      const name = url.pathname.split("/").pop() ?? "";
      if (init?.method === "PUT") {
        const created = { name };
        store.set(name, created);
        return json(created, 201);
      }
      const found = store.get(name);
      return found ? json(found) : json({ message: "NotFound" }, 404);
    });
    const client = testClient(mock);
    expect(statusOf(await rejection(client.vpnSitesGet(RG, "site1")))).toBe(404);
    await client.vpnSitesCreateOrUpdate(RG, "site1", { location: "West US" });
    const site: unknown = await client.vpnSitesGet(RG, "site1");
    expect(site).toEqual({ name: "site1" });
    expect(mock.calls).toHaveLength(3);
  });

  test("query parameters stay stable across retries", async () => {
    const versions: (string | null)[] = [];
    const mock = chaosMock(({ call, url }) => {
      versions.push(url.searchParams.get("api-version"));
      return call === 1 ? json({}, 503) : json({ value: [] });
    });
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB, baseDelayMs: 1 });
    await client.vpnGatewaysList();
    expect(versions).toEqual(["2019-07-01", "2019-07-01"]);
  });
});
