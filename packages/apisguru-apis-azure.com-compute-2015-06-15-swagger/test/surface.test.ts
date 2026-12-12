import { describe, expect, test } from "bun:test";
import * as sdk from "../src/index";

describe("public surface", () => {
  test("re-exports the client, the guards and the MCP catalogue", () => {
    expect(typeof sdk.OrchidClient).toBe("function");
    expect(typeof sdk.createClient).toBe("function");
    expect(typeof sdk.ApiError).toBe("function");
    expect(typeof sdk.createMcpServer).toBe("function");
    expect(typeof sdk.createMcpTools).toBe("function");
    expect(typeof sdk.pathParam).toBe("function");
    expect(typeof sdk.sanitizeJsonValue).toBe("function");
    expect(sdk.MCP_TOOLS.length).toBe(sdk.SDK_ENDPOINTS.length);
    expect(sdk.MCP_SERVER.tools.length).toBe(sdk.SDK_ENDPOINTS.length);
    expect(sdk.DEFAULT_API_VERSION).toBe("2015-06-15");
    expect(sdk.DEFAULT_BASE_URL).toBe("https://management.azure.com");
  });

  test("the default client applies the API version and the ARM origin", () => {
    const client = sdk.createClient({ subscriptionId: "sub-9" });
    const path = client.resolvePath("/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines", {});
    const url = client.buildUrl(path, { "api-version": client.apiVersion });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-9/providers/Microsoft.Compute/virtualMachines");
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
  });

  test("a custom base URL keeps its path prefix", () => {
    const client = sdk.createClient({ baseUrl: "https://proxy.test/arm/" });
    expect(client.baseUrl).toBe("https://proxy.test/arm");
    expect(client.buildUrl("/x").toString()).toBe("https://proxy.test/arm/x");
  });
});
