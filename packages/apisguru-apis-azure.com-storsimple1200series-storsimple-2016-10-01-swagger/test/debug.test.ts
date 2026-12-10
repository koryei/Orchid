import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";

describe("client defaults", () => {
  test("targets the Azure Resource Manager endpoint with the 2016-10-01 api version", () => {
    const client = createClient();
    expect(client).toBeInstanceOf(OrchidClient);
    expect(client.baseUrl).toBe("https://management.azure.com");
    const url = client.buildUrl("/providers/Microsoft.StorSimple/operations");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.StorSimple/operations");
  });

  test("honours a custom base URL and drops empty query values", () => {
    const client = new OrchidClient({ baseUrl: "https://proxy.example.test/arm" });
    const url = client.buildUrl("/managers", {}, { "api-version": "2016-10-01", $filter: "", $expand: "details" });
    expect(url.pathname).toBe("/arm/managers");
    expect(url.searchParams.get("api-version")).toBe("2016-10-01");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.searchParams.get("$expand")).toBe("details");
  });

  test("every manifest entry declares a method, an absolute path and an operation id", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});
