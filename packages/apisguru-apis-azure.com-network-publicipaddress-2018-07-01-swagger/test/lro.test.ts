import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type PublicIPAddress } from "../src/client";

const SUBSCRIPTION_ID = "subid";
const RESOURCE_GROUP = "rg1";
const ADDRESS_NAME = "test-ip";

const IP_ADDRESS: PublicIPAddress = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/publicIPAddresses/${ADDRESS_NAME}`,
  location: "westus",
  name: ADDRESS_NAME,
  type: "Microsoft.Network/publicIPAddresses",
  tags: { tag1: "value1" },
};

interface Call {
  url: string;
  method: string;
}

function scriptedFetch(
  script: (call: number) => Response
): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET" });
    return script(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function accepted(operationUrl?: string): Response {
  const headers: Record<string, string> = {};
  if (operationUrl !== undefined) {
    headers["azure-asyncoperation"] = operationUrl;
  }
  return new Response(null, { status: 202, headers });
}

describe("long-running operations", () => {
  test("createOrUpdate polls the async operation URL until it completes", async () => {
    const { fetch, calls } = scriptedFetch((call) =>
      call === 1 ? accepted("https://management.azure.com/operations/1") : json(IP_ADDRESS)
    );
    const client = new OrchidClient({ fetch, pollIntervalMs: 1 });
    const created = await client.createOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      body: IP_ADDRESS,
    });
    expect(created.name).toBe(ADDRESS_NAME);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("GET");
    expect(calls[1]?.url).toBe("https://management.azure.com/operations/1");
  });

  test("delete follows the location header of a 202 response", async () => {
    const { fetch, calls } = scriptedFetch((call) =>
      call === 1
        ? new Response(null, { status: 202, headers: { location: "https://management.azure.com/operations/2" } })
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, pollIntervalMs: 1 });
    await client.delete({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
    });
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url).toBe("https://management.azure.com/operations/2");
  });

  test("returns the accepted response when no operation URL is provided", async () => {
    const { fetch, calls } = scriptedFetch(() => accepted());
    const client = new OrchidClient({ fetch, pollIntervalMs: 1 });
    const result = await client.updateTags({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      body: { tags: { a: "b" } },
    });
    expect(result).toEqual({});
    expect(calls).toHaveLength(1);
  });

  test("ignores cross-origin operation URLs (SSRF guard)", async () => {
    const { fetch, calls } = scriptedFetch((call) =>
      call === 1 ? accepted("https://evil.example.com/steal") : json(IP_ADDRESS)
    );
    const client = new OrchidClient({ fetch, pollIntervalMs: 1 });
    const result = await client.updateTags({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      body: { tags: { a: "b" } },
    });
    expect(result).toEqual({});
    expect(calls).toHaveLength(1);
  });

  test("stops polling after maxPollAttempts", async () => {
    const { fetch, calls } = scriptedFetch(() => accepted("https://management.azure.com/operations/3"));
    const client = new OrchidClient({ fetch, pollIntervalMs: 1, maxPollAttempts: 2 });
    const result = await client.createOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      body: IP_ADDRESS,
    });
    expect(result).toEqual({});
    expect(calls).toHaveLength(3);
  });
});
