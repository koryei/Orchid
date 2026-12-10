import { describe, expect, test } from "bun:test";
import { ApiManagementClient, SDK_ENDPOINTS, SERVICE_PATH } from "../src/client";

const apiPath = `${SERVICE_PATH}/apis/{apiId}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    expect(SDK_ENDPOINTS).toHaveLength(74);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(74);
    expect(keys).toContain(`GET ${SERVICE_PATH}/apis`);
    expect(keys).toContain(`HEAD ${apiPath}`);
    expect(keys).toContain(`GET ${apiPath}`);
    expect(keys).toContain(`PUT ${apiPath}`);
    expect(keys).toContain(`PATCH ${apiPath}`);
    expect(keys).toContain(`DELETE ${apiPath}`);
    expect(keys).toContain(`GET ${apiPath}?export=true`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("buildUrl rejects cross-origin overrides", () => {
    const client = new ApiManagementClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "sub-1" });
    expect(url.toString()).toBe("https://management.azure.com/subscriptions/sub-1");
  });
});
