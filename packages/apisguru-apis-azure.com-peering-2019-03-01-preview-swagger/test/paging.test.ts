import { afterAll, describe, expect, test } from "bun:test";
import { OrchidClient, type Peering } from "../src/client";
import {
  PEERING_NAME,
  RESOURCE_GROUP,
  SUBSCRIPTION,
  clientFor,
  closeAll,
  json,
  mock,
} from "./mock-server";

afterAll(() => {
  closeAll();
});

const peering: Peering = {
  name: PEERING_NAME,
  kind: "Exchange",
  location: "eastus",
  sku: { family: "Exchange", name: "Basic_Exchange_Free", size: "Free", tier: "Basic" },
};

describe("chaos: paging and query edge cases over HTTP", () => {
  test("nextPage follows a same-origin nextLink through the mock server", async () => {
    const server = await mock((_call, request) => {
      const url = new URL(request.url);
      const page = url.searchParams.get("page");
      return page === null
        ? json({ value: [{ name: "first" }], nextLink: `${url.origin}/next?page=2` })
        : json({ value: [{ name: `page-${page}` }] });
    });
    const client = clientFor(server, { maxRetries: 0 });
    const first = await client.peeringsListBySubscription();
    expect(first.value?.[0]?.name).toBe("first");
    const second = await client.nextPage<{ value: { name: string }[] }>(first.nextLink ?? "");
    expect(second.value?.[0]?.name).toBe("page-2");
    expect(server.requests).toHaveLength(2);
  });

  test("nextPage retries a 503 from the page endpoint", async () => {
    const server = await mock((call) => (call === 1 ? json({ code: "Unavailable" }, 503) : json({ value: [] })));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const page = await client.nextPage<{ value: unknown[] }>(`${server.baseUrl}/next?page=3`);
    expect(page).toEqual({ value: [] });
    expect(server.requests).toHaveLength(2);
  });

  test("an api-version override reaches the wire", async () => {
    const server = await mock(() => json({ value: [] }));
    await clientFor(server).peeringLocationsList({ kind: "Exchange", apiVersion: "2020-01-01" });
    const url = new URL(server.requests[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.get("kind")).toBe("Exchange");
  });

  test("the request body survives the round trip unchanged", async () => {
    const server = await mock(() => json({ name: PEERING_NAME }));
    await clientFor(server).peeringsCreateOrUpdate({
      resourceGroupName: RESOURCE_GROUP,
      peeringName: PEERING_NAME,
      body: peering,
    });
    expect(JSON.parse(server.requests[0]?.body ?? "{}")).toEqual(peering);
    expect(server.requests[0]?.headers["content-type"]).toBe("application/json");
  });

  test("the subscription path segment is readable on the server", async () => {
    const server = await mock(() => json({ value: [] }));
    await clientFor(server).peerAsnsListBySubscription({});
    expect(new URL(server.requests[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Peering/peerAsns`
    );
  });
});
