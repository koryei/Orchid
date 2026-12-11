import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";

const TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}";

describe("URL building", () => {
  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(TEMPLATE, { subscriptionId: "../other", resourceGroupName: "rg", serviceName: "svc" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl(TEMPLATE, { subscriptionId: "sub", resourceGroupName: "a/b", serviceName: "svc" })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATE, {})).toThrow("Missing required path parameter");
  });

  test("rejects non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATE, {})).toThrow(
      "Unsupported protocol"
    );
  });

  test("encodes interpolated values and appends query parameters", () => {
    const url = new OrchidClient({ baseUrl: "https://management.azure.com" }).buildUrl(
      TEMPLATE,
      { subscriptionId: "sub 1", resourceGroupName: "rg&1", serviceName: "svc", authorizationProviderId: "p?1" },
      { "api-version": "2023-03-01-preview", "$top": 5 }
    );
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toContain("/subscriptions/sub%201/resourceGroups/rg%261/");
    expect(url.pathname.endsWith("/authorizationProviders/p%3F1")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
  });
});
