import { describe, expect, test } from "bun:test";
import { ApiManagementClient, SERVICE_PATH } from "../src/client";

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1" };

describe("path parameters", () => {
  test("service scope placeholders resolve from the caller", () => {
    const client = new ApiManagementClient(scope);
    const url = client.buildUrl(
      `${SERVICE_PATH}/apis/{apiId}`,
      { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1", apiId: "echo" },
      { "api-version": "2021-12-01-preview" }
    );
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/apis/echo"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
  });

  test("missing path parameters are rejected", () => {
    const client = new ApiManagementClient(scope);
    expect(() => client.buildUrl("/apis/{apiId}")).toThrow("Missing path parameter: apiId");
  });
});
