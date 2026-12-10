import { describe, expect, test } from "bun:test";
import * as barrel from "../src/index";

describe("public barrel", () => {
  test("re-exports the SDK and MCP surface", () => {
    expect(Array.isArray(barrel.SDK_ENDPOINTS)).toBe(true);
    expect(Array.isArray(barrel.MCP_TOOLS)).toBe(true);
    expect(typeof barrel.createClient).toBe("function");
    expect(typeof barrel.createMcpServer).toBe("function");
    expect(typeof barrel.createMcpTools).toBe("function");
    expect(typeof barrel.parseEndpointTable).toBe("function");
    expect(typeof barrel.buildInputSchema).toBe("function");
    expect(typeof barrel.toolName).toBe("function");
    expect(barrel.MCP_SERVER.name).toBe(barrel.MCP_SERVER_NAME);
  });

  test("createClient returns a configured client", () => {
    const client = barrel.createClient({ baseUrl: "https://ghe.example.com/api/v3", token: "t" });
    expect(client).toBeInstanceOf(barrel.OrchidClient);
    expect(client.baseUrl).toBe("https://ghe.example.com/api/v3");
    expect(client.buildUrl("/meta").toString()).toBe("https://ghe.example.com/api/v3/meta");
  });

  test("ApiError carries status and body", () => {
    const error = new barrel.ApiError("boom", 404, { message: "Not Found" });
    expect(error.name).toBe("ApiError");
    expect(error.status).toBe(404);
    expect(error.body).toEqual({ message: "Not Found" });
  });
});
