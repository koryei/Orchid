import { describe, expect, test } from "bun:test";
import { NetworkInterfacesClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("endpoint parity", () => {
  test("every SDK endpoint has one MCP tool", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("default MCP tools are bound to a usable client", () => {
    const client = new NetworkInterfacesClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/networkInterfaces", {
      "api-version": "2016-09-01",
    });
    expect(url.toString()).toBe(
      "https://management.azure.com/subscriptions/sub/providers/Microsoft.Network/networkInterfaces?api-version=2016-09-01"
    );
    expect(MCP_TOOLS.every((tool) => tool.operationId.length > 0)).toBe(true);
  });
});
