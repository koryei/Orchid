import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient } from "../src/client";
import { NAMESPACE, NAMESPACE_NAME, RESOURCE_GROUP, SUB_ID } from "./fixtures";
import { elapsed, jsonStep, rejectionOf, scripted } from "./chaos-helpers";

const NS_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  namespaceName: NAMESPACE_NAME,
} as const;

describe("chaos: refresh windows across bursts", () => {
  test("each concurrent burst opens exactly one new refresh window", async () => {
    const mock = scripted([jsonStep(NAMESPACE)]);
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getNamespace(NS_PARAMS), client.listQueues(NS_PARAMS)]);
    expect(refreshes).toBe(1);
    await Promise.all([client.listTopics(NS_PARAMS), client.listOperations()]);
    expect(refreshes).toBe(2);
    expect(new Set(mock.calls.slice(0, 2).map((call) => call.headers.get("Authorization")))).toEqual(
      new Set(["Bearer token-1"])
    );
    expect(new Set(mock.calls.slice(2).map((call) => call.headers.get("Authorization")))).toEqual(
      new Set(["Bearer token-2"])
    );
  });

  test("a rejected window does not poison the next concurrent burst", async () => {
    const mock = scripted([jsonStep(NAMESPACE)]);
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      maxRetries: 0,
      accessToken: async () => {
        refreshes += 1;
        if (refreshes === 1) {
          throw new Error("refresh failed");
        }
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    const first = await rejectionOf(client.getNamespace(NS_PARAMS));
    expect(first.message).toBe("refresh failed");
    const values = await Promise.all([client.getNamespace(NS_PARAMS), client.getNamespace(NS_PARAMS)]);
    expect(values.map((value) => value.name)).toEqual([NAMESPACE_NAME, NAMESPACE_NAME]);
    expect(refreshes).toBe(2);
    expect(new Set(mock.calls.map((call) => call.headers.get("Authorization")))).toEqual(new Set(["Bearer token-2"]));
  });

  test("an empty token from a shared window omits the header for every waiter", async () => {
    const mock = scripted([jsonStep(NAMESPACE)]);
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "";
      },
    });
    await Promise.all([client.getNamespace(NS_PARAMS), client.listTopics(NS_PARAMS)]);
    expect(refreshes).toBe(1);
    expect(mock.calls.map((call) => call.headers.get("Authorization"))).toEqual([null, null]);
  });

  test("a 503 Retry-After is honoured by the retry backoff", async () => {
    const mock = scripted([
      jsonStep({ code: "ServiceUnavailable" }, 503, { "Retry-After": "0.05" }),
      jsonStep(NAMESPACE),
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const { value, ms } = await elapsed(() => client.getNamespace(NS_PARAMS));
    expect(value.name).toBe(NAMESPACE_NAME);
    expect(ms).toBeGreaterThanOrEqual(45);
    expect(mock.calls).toHaveLength(2);
  });
});
