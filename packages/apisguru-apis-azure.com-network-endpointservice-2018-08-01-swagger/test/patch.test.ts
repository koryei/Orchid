import { describe, expect, test } from "bun:test";
import * as publicApi from "../src/index";

describe("public surface", () => {
  test("index.ts re-exports the SDK and MCP entry points", () => {
    expect(typeof publicApi.OrchidClient).toBe("function");
    expect(typeof publicApi.createClient).toBe("function");
    expect(typeof publicApi.ApiError).toBe("function");
    expect(Array.isArray(publicApi.SDK_ENDPOINTS)).toBe(true);
    expect(Array.isArray(publicApi.MCP_TOOLS)).toBe(true);
    expect(typeof publicApi.createMcpServer).toBe("function");
    expect(typeof publicApi.createMcpTools).toBe("function");
    expect(publicApi.MCP_SERVER.name.endsWith("network-endpointservice-2018-08-01-swagger")).toBe(true);
  });

  test("resolveUrl keeps requests on the configured origin", () => {
    const client = publicApi.createClient({ baseUrl: "https://management.azure.com" });
    expect(client.resolveUrl("/subscriptions/x").toString()).toBe(
      "https://management.azure.com/subscriptions/x"
    );
    expect(() => client.resolveUrl("https://evil.example.test/x")).toThrow("SSRF blocked");
  });
});
