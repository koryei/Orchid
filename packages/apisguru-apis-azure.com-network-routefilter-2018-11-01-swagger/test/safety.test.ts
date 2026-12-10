import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";

describe("OrchidClient path and origin safety", () => {
  test("defaults to the Azure management origin and honours custom roots", () => {
    const client = new OrchidClient();
    expect(client.buildUrl("/routeFilters").origin).toBe("https://management.azure.com");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/routeFilters")).toThrow(
      "Unsupported protocol"
    );
    expect(new OrchidClient({ baseUrl: "http://example.test" }).buildUrl("/routeFilters").origin).toBe(
      "http://example.test"
    );
  });

  test("refuses traversal, separators and empty path parameters", async () => {
    const client = new OrchidClient();
    await expect(client.listRouteFilters({ subscriptionId: "../../etc/passwd" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.listRouteFilters({ subscriptionId: "a/b" })).rejects.toThrow("Unsafe path parameter");
    await expect(client.listRouteFilters({ subscriptionId: "" })).rejects.toThrow("Empty path parameter");
  });

  test("missing path parameters raise a descriptive error", async () => {
    const client = new OrchidClient();
    const scope = { subscriptionId: "subid", resourceGroupName: "rg1", routeFilterName: "f" };
    const broken = { ruleName: undefined } as unknown as { ruleName: string };
    await expect(client.getRouteFilterRule({ ...scope, ...broken })).rejects.toThrow("Missing path parameter");
  });

  test("injected CRLF header values are rejected", async () => {
    const client = new OrchidClient({
      fetch: async () => new Response("{}", { status: 200 }),
      maxRetries: 0,
      headers: { "X-Test": "a\r\nInjected: 1" },
    });
    await expect(client.listRouteFilters({ subscriptionId: "subid" })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("keeps the api-version query when building URLs", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/subscriptions/subid/routeFilters", { "api-version": "2018-11-01" });
    expect(url.pathname).toBe("/subscriptions/subid/routeFilters");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
  });
});
