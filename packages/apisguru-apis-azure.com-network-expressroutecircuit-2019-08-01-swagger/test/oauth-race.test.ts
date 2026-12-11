import { describe, expect, test } from "bun:test";
import { SingleFlightTokenRefresher, withTokenRefresh } from "../src/auth";
import { OrchidClient } from "../src/client";
import { CIRCUIT, CIRCUIT_PARAMS, json, mockServer } from "./chaos-mock";

/** Refresh function that resolves after `delayMs` and counts its invocations. */
function countingRefresh(state: { calls: number }, delayMs = 5) {
  let token = "stale-token";
  const refresh = async (): Promise<string> => {
    state.calls += 1;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    token = `fresh-token-${state.calls}`;
    return token;
  };
  return refresh;
}

describe("chaos: OAuth refresh races", () => {
  test("eight concurrent 401s trigger exactly one refresh", async () => {
    const state = { calls: 0 };
    const refresher = new SingleFlightTokenRefresher("stale-token", countingRefresh(state));
    const server = mockServer((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer stale-token" ? json({ code: 401 }, 401) : json(CIRCUIT);
    });
    const client = new OrchidClient({
      fetch: withTokenRefresh(server.fetch, refresher),
      accessToken: "stale-token",
      maxRetries: 0,
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, () => client.expressRouteCircuitsGet(CIRCUIT_PARAMS))
    );
    expect(state.calls).toBe(1);
    expect(refresher.refreshes).toBe(1);
    expect(results).toHaveLength(8);
    expect(results.every((entry) => entry.name === "circuitName")).toBe(true);
  });

  test("sequential 401s do not refresh twice for the same token", async () => {
    const state = { calls: 0 };
    const refresher = new SingleFlightTokenRefresher("stale-token", countingRefresh(state, 1));
    const server = mockServer((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer stale-token" ? json({ code: 401 }, 401) : json(CIRCUIT);
    });
    const client = new OrchidClient({
      fetch: withTokenRefresh(server.fetch, refresher),
      accessToken: "stale-token",
      maxRetries: 0,
    });
    await client.expressRouteCircuitsGet(CIRCUIT_PARAMS);
    await client.expressRouteCircuitsGet(CIRCUIT_PARAMS);
    await client.expressRouteCircuitsGet(CIRCUIT_PARAMS);
    expect(state.calls).toBe(1);
  });

  test("a failed refresh is not retried for the same rejected token", async () => {
    const state = { calls: 0 };
    const refresher = new SingleFlightTokenRefresher("stale-token", async () => {
      state.calls += 1;
      throw new Error("refresh endpoint down");
    });
    const server = mockServer(() => json({ code: 401 }, 401));
    const client = new OrchidClient({
      fetch: withTokenRefresh(server.fetch, refresher),
      accessToken: "stale-token",
      maxRetries: 0,
    });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).rejects.toThrow("HTTP 401");
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).rejects.toThrow("HTTP 401");
    expect(state.calls).toBe(1);
  });

  test("a later rejected token can refresh again after a successful rotation", async () => {
    const state = { calls: 0 };
    const refresher = new SingleFlightTokenRefresher("stale-token", countingRefresh(state, 1));
    let rejected = new Set<string>(["stale-token", "fresh-token-1"]);
    const server = mockServer((_url, init) => {
      const token = SingleFlightTokenRefresher.tokenFrom(new Headers(init?.headers)) ?? "";
      return rejected.has(token) ? json({ code: 401 }, 401) : json(CIRCUIT);
    });
    const client = new OrchidClient({
      fetch: withTokenRefresh(server.fetch, refresher),
      accessToken: "stale-token",
      maxRetries: 0,
    });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).rejects.toThrow("HTTP 401");
    rejected = new Set<string>();
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(state.calls).toBe(1);
  });

  test("the fresh token never leaks into thrown errors", async () => {
    const state = { calls: 0 };
    const refresher = new SingleFlightTokenRefresher("stale-token", countingRefresh(state, 1));
    const server = mockServer(() => json({ code: 401, message: "unauthorized" }, 401));
    const client = new OrchidClient({
      fetch: withTokenRefresh(server.fetch, refresher),
      accessToken: "stale-token",
      maxRetries: 0,
    });
    const error = await client
      .expressRouteCircuitsGet(CIRCUIT_PARAMS)
      .catch((caught: unknown) => caught);
    expect(JSON.stringify(error instanceof Error ? error.message : error)).not.toContain(
      "fresh-token"
    );
  });

  test("non-401 failures never trigger a refresh", async () => {
    const state = { calls: 0 };
    const refresher = new SingleFlightTokenRefresher("stale-token", countingRefresh(state, 1));
    const server = mockServer(() => json({ code: 403, message: "forbidden" }, 403));
    const client = new OrchidClient({
      fetch: withTokenRefresh(server.fetch, refresher),
      accessToken: "stale-token",
      maxRetries: 0,
    });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).rejects.toThrow("HTTP 403");
    expect(state.calls).toBe(0);
  });

  test("tokenFrom parses only well formed bearer headers", () => {
    expect(
      SingleFlightTokenRefresher.tokenFrom(new Headers({ Authorization: "Bearer abc" }))
    ).toBe("abc");
    expect(SingleFlightTokenRefresher.tokenFrom(new Headers({ Authorization: "Basic abc" }))).toBe(
      undefined
    );
    expect(SingleFlightTokenRefresher.tokenFrom(new Headers())).toBe(undefined);
  });
});
