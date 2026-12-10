import { describe, expect, test } from "bun:test";
import { SubscriptionsClient, type FetchLike } from "../src/client";

describe("path parameter handling", () => {
  test("missing path parameters are rejected before any request", async () => {
    let called = 0;
    const fetchImpl: FetchLike = async () => {
      called += 1;
      return new Response("{}", { status: 200 });
    };
    const client = new SubscriptionsClient({ fetch: fetchImpl });
    await expect(client.request("GET", "/subscriptions-group/{groupId}")).rejects.toThrow(
      "Missing path parameter: groupId"
    );
    expect(called).toBe(0);
  });

  test("every placeholder is substituted for the retry endpoint", () => {
    const client = new SubscriptionsClient({ baseUrl: "https://account.env.com.br/api/rns" });
    const url = client.buildUrl("/subscriptions-group/{groupid}/instances/{instanceId}/retry", {
      groupid: "12",
      instanceId: "34",
    });
    expect(url.pathname).toBe("/api/rns/subscriptions-group/12/instances/34/retry");
  });
});
