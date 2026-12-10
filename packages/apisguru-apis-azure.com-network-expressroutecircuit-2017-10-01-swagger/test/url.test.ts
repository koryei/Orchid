import { describe, expect, test } from "bun:test";
import { OrchidClient, PATHS, type FetchLike } from "../src/client";

describe("URL and path construction", () => {
  test("buildUrl appends query parameters and skips empty values", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/s/providers/Microsoft.Network", {
      "api-version": "2017-10-01",
      empty: "",
      missing: undefined,
      nothing: null,
      flag: false,
      count: 0,
    });
    expect(url.pathname).toBe("/subscriptions/s/providers/Microsoft.Network");
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
    expect(url.searchParams.has("nothing")).toBe(false);
    expect(url.searchParams.get("flag")).toBe("false");
    expect(url.searchParams.get("count")).toBe("0");
  });

  test("buildUrl keeps the base path and normalizes trailing slashes", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/prefix/" });
    expect(client.buildUrl("relative").toString()).toBe("https://example.test/prefix/relative");
  });

  test("resolvePath substitutes every placeholder and percent-encodes values", () => {
    const client = new OrchidClient({ subscriptionId: "sub/1" });
    const resolved = client.resolvePath(PATHS.peering, {
      resourceGroupName: "rg with space",
      circuitName: "c1",
      peeringName: "p#1",
    });
    expect(resolved).toBe(
      "/subscriptions/sub%2F1/resourceGroups/rg%20with%20space/providers/Microsoft.Network/expressRouteCircuits/c1/peerings/p%231"
    );
    expect(resolved.includes("{")).toBe(false);
  });

  test("resolvePath reports the first missing placeholder", () => {
    const client = new OrchidClient();
    expect(() => client.resolvePath(PATHS.circuitsAll)).toThrow("Missing path parameter: subscriptionId");
    expect(() => client.resolvePath(PATHS.circuit, { subscriptionId: "s" })).toThrow(
      "Missing path parameter: resourceGroupName"
    );
  });

  test("per-call subscription overrides the client default", () => {
    const client = new OrchidClient({ subscriptionId: "default-sub" });
    expect(client.resolvePath(PATHS.circuitsAll, { subscriptionId: "other-sub" })).toBe(
      "/subscriptions/other-sub/providers/Microsoft.Network/expressRouteCircuits"
    );
  });

  test("every SDK path resolves to an absolute subscription-scoped route", () => {
    const fetch: FetchLike = async () => new Response("{}", { status: 200 });
    const client = new OrchidClient({ fetch, subscriptionId: "s" });
    const params = {
      resourceGroupName: "rg",
      circuitName: "c",
      authorizationName: "a",
      peeringName: "p",
      devicePath: "d",
    };
    for (const path of Object.values(PATHS)) {
      expect(client.resolvePath(path, params).startsWith("/subscriptions/s/")).toBe(true);
    }
  });

  test("custom api-version is reflected in request URLs", async () => {
    const seen: string[] = [];
    const fetch: FetchLike = async (input) => {
      seen.push(String(input));
      return new Response("{}", { status: 200 });
    };
    const client = new OrchidClient({ fetch, subscriptionId: "subid", apiVersion: "2020-01-01" });
    await client.listAll();
    expect(seen[0]).toBe(
      "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/expressRouteCircuits?api-version=2020-01-01"
    );
  });
});
