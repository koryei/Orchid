import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";

describe("SDK endpoint manifest", () => {
  const byOperationId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));

  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(25);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(25);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(25);
  });

  test("declares the expected HTTP methods per operation", () => {
    expect(byOperationId.get("Product_ListByService")?.method).toBe("GET");
    expect(byOperationId.get("Product_CreateOrUpdate")?.method).toBe("PUT");
    expect(byOperationId.get("Product_Update")?.method).toBe("PATCH");
    expect(byOperationId.get("Product_Delete")?.method).toBe("DELETE");
    expect(byOperationId.get("Product_GetEntityTag")?.method).toBe("HEAD");
    expect(byOperationId.get("ProductPolicy_GetEntityTag")?.method).toBe("HEAD");
    expect(byOperationId.get("Tag_GetEntityStateByProduct")?.method).toBe("HEAD");
    expect(byOperationId.get("ProductSubscriptions_List")?.method).toBe("GET");
  });

  test("every path is templated and rooted at the resource provider", () => {
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.path.startsWith("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}")).toBe(true);
      expect(entry.path).toContain("/providers/Microsoft.ApiManagement/service/{serviceName}/products");
    }
  });
});
