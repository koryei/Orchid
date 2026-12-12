import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

const VNETS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";

type ReplyFactory = () => Response;

const ok: ReplyFactory = () => new Response(JSON.stringify({ ok: true }), { status: 200 });
const unauthorized: ReplyFactory = () => new Response("{}", { status: 401 });
const throttled: ReplyFactory = () => new Response("{}", { status: 429, headers: { "Retry-After": "0" } });

/** Each reply is built per call so a reused status never reuses a consumed body. */
function sequence(factories: ReplyFactory[]): { fetch: FetchLike; calls: () => number } {
  let index = 0;
  const fetchImpl: FetchLike = async () => {
    const factory = factories[Math.min(index, factories.length - 1)] ?? (() => new Response("{}"));
    index += 1;
    return factory();
  };
  return { fetch: fetchImpl, calls: () => index };
}

describe("OAuth refresh retry budget", () => {
  test("a refresh after 401 does not consume the retry budget for a later 429", async () => {
    const mock = sequence([unauthorized, throttled, ok]);
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: "s",
      accessToken: "stale",
      maxRetries: 1,
      baseDelayMs: 1,
      refreshAccessToken: async () => "fresh",
    });
    await expect(client.call("GET", VNETS, { resourceGroupName: "rg" })).resolves.toEqual({ ok: true });
    expect(mock.calls()).toBe(3);
    expect(client.token).toBe("fresh");
  });

  test("a refresh followed by a second 401 fails without refreshing again", async () => {
    let refreshes = 0;
    const mock = sequence([unauthorized]);
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: "s",
      accessToken: "stale",
      maxRetries: 0,
      refreshAccessToken: async () => {
        refreshes += 1;
        return "fresh";
      },
    });
    await expect(client.call("GET", VNETS, { resourceGroupName: "rg" })).rejects.toThrow("HTTP 401");
    expect(mock.calls()).toBe(2);
    expect(refreshes).toBe(1);
  });
});

describe("client helpers", () => {
  test("isKnownEndpoint recognises table entries and rejects unknown pairs", () => {
    const client = new OrchidClient({ fetch: sequence([ok]).fetch });
    expect(client.isKnownEndpoint("get", VNETS)).toBe(true);
    expect(client.isKnownEndpoint("GET", `${VNETS}/{virtualNetworkName}/subnets`)).toBe(true);
    expect(client.isKnownEndpoint("PATCH", VNETS)).toBe(false);
    expect(client.isKnownEndpoint("GET", "/subscriptions/{subscriptionId}/unknown")).toBe(false);
  });

  test("segment encodes separators and refuses traversal", () => {
    const client = new OrchidClient({ fetch: sequence([ok]).fetch });
    expect(client.segment("rg/prod")).toBe("rg%2Fprod");
    expect(() => client.segment("..")).toThrow("Path traversal");
    expect(() => client.segment("")).toThrow("must not be empty");
  });

  test("a rejecting refresh propagates to the caller", async () => {
    const mock = sequence([unauthorized]);
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: "s",
      accessToken: "stale",
      maxRetries: 0,
      refreshAccessToken: async () => {
        throw new Error("refresh endpoint down");
      },
    });
    await expect(client.call("GET", VNETS, { resourceGroupName: "rg" })).rejects.toThrow(
      "refresh endpoint down"
    );
    expect(mock.calls()).toBe(1);
  });
});
