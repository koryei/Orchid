import { describe, expect, test } from "bun:test";
import * as sdk from "../src/index";

describe("public entry point", () => {
  test("re-exports the SDK manifest, the MCP catalogue and the client", () => {
    expect(sdk.SDK_ENDPOINTS).toHaveLength(36);
    expect(sdk.MCP_TOOLS).toHaveLength(36);
    expect(typeof sdk.createClient).toBe("function");
    expect(typeof sdk.createMcpServer).toBe("function");
    expect(typeof sdk.encodeSegment).toBe("function");
    expect(typeof sdk.redactSecrets).toBe("function");
    expect(sdk.ARM.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
    const client = sdk.createClient({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
    expect(client.apiVersion).toBe("2019-07-01");
    expect(client.baseUrl).toBe("https://management.azure.com");
    expect(sdk.MCP_SERVER.name).toBe("apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger");
    expect(sdk.MCP_SERVER.version).toBe("2019-07-01");
    expect(sdk.MCP_SERVER.listTools()).toHaveLength(36);
  });

  test("public error classes are usable by consumers", () => {
    const apiError = new sdk.ApiError("HTTP 404", 404, { code: "NotFound" });
    expect(apiError).toBeInstanceOf(Error);
    expect(apiError.status).toBe(404);
    expect(new sdk.UnsafeInputError("bad").name).toBe("UnsafeInputError");
  });
});
