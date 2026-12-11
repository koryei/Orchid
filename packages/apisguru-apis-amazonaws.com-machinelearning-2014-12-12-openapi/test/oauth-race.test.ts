import { afterEach, describe, expect, test } from "bun:test";
import { MachineLearningClient } from "../src/client";
import type { JsonObject } from "../src/client";
import { SingleFlight } from "../src/security";
import {
  chaosClient,
  oauthRefresh,
  ok,
  outage,
  seededRandom,
  startChaosServer,
  throttle,
  waitFor,
  type ChaosServer,
  type RefreshStats,
  type Step,
} from "./chaos";

const MODEL_ID = "exampleModelId";
let running: ChaosServer | null = null;
const stats = (): RefreshStats => ({ runs: 0, issued: [] });

function server(...plan: Step[]): ChaosServer {
  running = startChaosServer(...plan);
  return running;
}

afterEach(async () => {
  if (running !== null) {
    await running.close();
    running = null;
  }
});

describe("oauth refresh race: single flight", () => {
  test("sixteen concurrent refreshes issue exactly one token", async () => {
    const refresh = oauthRefresh(stats());
    const results = await Promise.all(Array.from({ length: 16 }, () => refresh.run()));

    expect(new Set(results).size).toBe(1);
    expect(results[0]).toBe("token-1");
  });

  test("the counter proves only one issuer ran", async () => {
    const counters = stats();
    const refresh = oauthRefresh(counters);
    await Promise.all([refresh.run(), refresh.run(), refresh.run()]);

    expect(counters.runs).toBe(1);
    expect(counters.issued).toEqual(["token-1"]);
  });

  test("a sequential refresh after the flight completes issues a new token", async () => {
    const counters = stats();
    const refresh = oauthRefresh(counters);
    expect(await refresh.run()).toBe("token-1");
    expect(await refresh.run()).toBe("token-2");
    expect(counters.runs).toBe(2);
  });

  test("a failed refresh does not poison later flights", async () => {
    let attempts = 0;
    const flight = new SingleFlight<string>(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("refresh denied");
      await new Promise((resolve) => setTimeout(resolve, 2));
      return `token-${attempts}`;
    });

    await expect(flight.run()).rejects.toThrow(/refresh denied/);
    expect(await flight.run()).toBe("token-2");
    expect(await flight.run()).toBe("token-3");
  });

  test("a rejected flight is shared by every concurrent waiter", async () => {
    let attempts = 0;
    const flight = new SingleFlight<string>(async () => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 3));
      throw new Error("issuer unavailable");
    });

    const settled = await Promise.allSettled([flight.run(), flight.run(), flight.run()]);

    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  test("interleaved callers under a seeded schedule still collapse to one flight", async () => {
    const counters = stats();
    const refresh = oauthRefresh(counters, 4);
    const random = seededRandom(7);
    const tasks: Array<Promise<string>> = [];
    for (let i = 0; i < 12; i += 1) {
      tasks.push(
        (async () => {
          await new Promise((resolve) => setTimeout(resolve, Math.floor(random() * 3)));
          return refresh.run();
        })()
      );
    }
    const tokens = await Promise.all(tasks);

    expect(new Set(tokens).size).toBe(1);
    expect(counters.runs).toBe(1);
  });
});

describe("oauth refresh race: with the SDK under load", () => {
  test("a token rotated once is used by every concurrent request", async () => {
    const chaos = server(ok({ MLModelId: MODEL_ID }));
    const counters = stats();
    const refresh = oauthRefresh(counters);
    const token = await refresh.run();
    const client = chaosClient(chaos, { headers: { Authorization: `Bearer ${token}` } });

    await Promise.all(Array.from({ length: 5 }, () => client.getMLModel({ MLModelId: MODEL_ID })));

    expect(counters.runs).toBe(1);
    expect(chaos.calls).toHaveLength(5);
    for (const call of chaos.calls) {
      expect(call.authorization).toBe(`Bearer ${token}`);
    }
  });

  test("a refresh during retries does not multiply the refresh count", async () => {
    const chaos = server(throttle(0), outage(503), ok({ MLModelId: MODEL_ID }));
    const counters = stats();
    const refresh = oauthRefresh(counters);
    const client = chaosClient(chaos, { maxRetries: 3 });

    const pending = client.getMLModel({ MLModelId: MODEL_ID });
    await Promise.all([refresh.run(), refresh.run(), refresh.run()]);
    const res = await pending;

    expect(res.MLModelId).toBe(MODEL_ID);
    expect(counters.runs).toBe(1);
    expect(chaos.calls).toHaveLength(3);
  });

  test("a refreshed token replaces a stale one on the next call", async () => {
    const chaos = server(throttle(0), ok({ MLModelId: MODEL_ID }));
    const counters = stats();
    const refresh = oauthRefresh(counters);
    const stale = "stale-token-value";
    const client = chaosClient(chaos, { maxRetries: 0, headers: { Authorization: `Bearer ${stale}` } });

    await expect(client.getMLModel({ MLModelId: MODEL_ID })).rejects.toThrow();
    const fresh = await refresh.run();
    const res = await client.getMLModel(
      { MLModelId: MODEL_ID },
      { headers: { Authorization: `Bearer ${fresh}` } }
    );

    expect(res.MLModelId).toBe(MODEL_ID);
    expect(counters.runs).toBe(1);
    expect(chaos.calls).toHaveLength(2);
    expect(chaos.calls[0]?.authorization).toBe(`Bearer ${stale}`);
    expect(chaos.calls[1]?.authorization).toBe(`Bearer ${fresh}`);
  });

  test("waiters observe the same token object while the issuer is pending", async () => {
    const counters = stats();
    const refresh = oauthRefresh(counters, 8);
    const first = refresh.run();
    await waitFor(() => counters.runs === 1);
    const second = refresh.run();

    expect(second).toBe(first);
    expect(await second).toBe("token-1");
  });

  test("a background rotation loop issues one token per completed flight", async () => {
    const counters = stats();
    const refresh = oauthRefresh(counters, 2);
    for (let round = 0; round < 3; round += 1) {
      const tokens = await Promise.all([refresh.run(), refresh.run(), refresh.run()]);
      expect(new Set(tokens).size).toBe(1);
    }

    expect(counters.runs).toBe(3);
    expect(counters.issued).toEqual(["token-1", "token-2", "token-3"]);
  });

  test("the client keeps working after a rejected refresh", async () => {
    const chaos = server(ok({ MLModelId: MODEL_ID }));
    let attempts = 0;
    const flight = new SingleFlight<string>(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("issuer unavailable");
      return `token-${attempts}`;
    });

    await expect(flight.run()).rejects.toThrow();
    const token = await flight.run();
    const client = new MachineLearningClient({
      baseUrl: chaos.origin,
      fetch: chaos.fetch,
      headers: { Authorization: `Bearer ${token}` },
    });

    const res = await client.getMLModel({ MLModelId: MODEL_ID });

    expect(res.MLModelId).toBe(MODEL_ID);
    expect(chaos.calls[0]?.authorization).toBe("Bearer token-2");
    expect(JSON.parse(chaos.calls[0]?.body ?? "{}") as JsonObject).toEqual({ MLModelId: MODEL_ID });
  });
});
