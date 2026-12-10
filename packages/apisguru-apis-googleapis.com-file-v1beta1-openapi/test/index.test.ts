import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_SERVER,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  createMcpServer,
} from "../src/index";

describe("public entry point", () => {
  test("re-exports the client and MCP surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    expect(MCP_TOOLS).toHaveLength(16);
    expect(typeof OrchidClient).toBe("function");
    expect(typeof ApiError).toBe("function");
    expect(typeof createClient).toBe("function");
    expect(typeof createMcpServer).toBe("function");
    expect(MCP_SERVER.tools).toHaveLength(16);
  });

  test("default MCP server reports unknown tools without network access", async () => {
    const result = await MCP_SERVER.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: nope");
  });

  test("default client targets the OpenAPI server URL", () => {
    const client = createClient();
    expect(client.baseUrl).toBe("https://file.googleapis.com");
    expect(client.buildUrl("/v1beta1/projects").toString()).toBe("https://file.googleapis.com/v1beta1/projects");
  });
});
