import { describe, expect, test } from "bun:test";
import * as api from "../src/index";

describe("package entry point", () => {
  test("re-exports the SDK, endpoint manifest and MCP catalogue", () => {
    expect(typeof api.OrchidClient).toBe("function");
    expect(typeof api.createClient).toBe("function");
    expect(typeof api.ApiError).toBe("function");
    expect(Array.isArray(api.SDK_ENDPOINTS)).toBe(true);
    expect(Array.isArray(api.MCP_TOOLS)).toBe(true);
    expect(typeof api.createMcpServer).toBe("function");
    expect(typeof api.createMcpTools).toBe("function");
    expect(api.MCP_SERVER.tools).toHaveLength(api.MCP_TOOLS.length);
  });

  test("createClient returns a configured OrchidClient", () => {
    const client = api.createClient({ baseUrl: "https://example.test/API/v3", apiToken: "t" });
    expect(client instanceof api.OrchidClient).toBe(true);
    expect(client.buildUrl("/distributions").toString()).toBe(
      "https://example.test/API/v3/distributions"
    );
  });
});
