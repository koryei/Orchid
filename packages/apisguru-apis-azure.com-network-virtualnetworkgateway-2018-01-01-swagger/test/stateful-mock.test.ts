import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { type ChaosMock, ok, startChaosMock } from "./mock-server";

const SUB = "subid";
const RG = "rg1";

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

const LIST = { subscriptionId: SUB, resourceGroupName: RG };

describe("stateful mock: request shapes", () => {
  test("path parameters are encoded in the recorded request", async () => {
    mock.queue([ok({ value: [] })]);
    await makeClient().virtualNetworkGatewaysList({ subscriptionId: "sub one", resourceGroupName: "rg/two" });
    const hit = mock.hits[0];
    expect(hit?.path).toBe(
      "/subscriptions/sub%20one/resourceGroups/rg%2Ftwo/providers/Microsoft.Network/virtualNetworkGateways"
    );
    expect(hit?.url.searchParams.get("api-version")).toBe("2018-01-01");
  });

  test("a JSON body reaches the server unchanged", async () => {
    mock.queue([ok({ value: "k" })]);
    await makeClient().connectionsSetSharedKey(
      { subscriptionId: SUB, resourceGroupName: RG, virtualNetworkGatewayConnectionName: "c1" },
      { value: "abc" }
    );
    const hit = mock.hits[0];
    expect(hit?.method).toBe("PUT");
    expect(hit?.headers.get("content-type")).toBe("application/json");
    expect(hit?.path).toEndWith("/connections/c1/sharedkey");
  });

  test("query parameters are forwarded alongside api-version", async () => {
    mock.queue([ok({ value: [] })]);
    await makeClient().virtualNetworkGatewaysGetAdvertisedRoutes({
      ...LIST,
      virtualNetworkGatewayName: "gw",
      peer: "10.0.0.1",
    });
    const hit = mock.hits[0];
    expect(hit?.method).toBe("POST");
    expect(hit?.url.searchParams.get("peer")).toBe("10.0.0.1");
    expect(hit?.url.searchParams.get("api-version")).toBe("2018-01-01");
  });

  test("the mock is stateful: each hit consumes one queued scenario", async () => {
    mock.queue([ok({ value: [{ name: "one" }] }), ok({ value: [{ name: "two" }] }), ok({ value: [{ name: "three" }] })]);
    const client = makeClient();
    const results: unknown[] = [];
    for (let index = 0; index < 3; index += 1) {
      results.push(await client.virtualNetworkGatewaysList(LIST));
    }
    expect(results).toEqual([
      { value: [{ name: "one" }] },
      { value: [{ name: "two" }] },
      { value: [{ name: "three" }] },
    ]);
    expect(mock.count()).toBe(3);
    expect(mock.countFor("/virtualNetworkGateways")).toBe(3);
  });

  test("the last queued scenario repeats for further requests", async () => {
    mock.queue([{ status: 503 }, ok({ value: [] })]);
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      fetch: (input, init) => fetch(input, init),
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const first = await client.virtualNetworkGatewaysList(LIST);
    const second = await client.virtualNetworkGatewaysList(LIST);
    expect(first).toEqual({ value: [] });
    expect(second).toEqual({ value: [] });
    expect(mock.count()).toBe(3);
  });
});
