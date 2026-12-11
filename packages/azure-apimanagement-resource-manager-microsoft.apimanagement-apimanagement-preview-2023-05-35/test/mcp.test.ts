import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";
import { COLLECTION, startMockServer, type MockHandle } from "./mock-server.js";

let mock: MockHandle;

beforeAll(() => {
  mock = startMockServer();
});

afterAll(() => {
  mock.stop();
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with a strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through the tool handler", async () => {
    mock.reset();
    mock.plan({ body: COLLECTION });
    const context = createToolContext({ baseUrl: mock.baseUrl, subscriptionId: "sub-6" });
    const result = (await callTool(
      "apim_TagResource_ListByService",
      { resourceGroupName: "rg", serviceName: "svc", top: 1 },
      context
    )) as { count?: number };
    expect(result.count).toBe(1);
    expect(mock.captured[0]?.search.get("$top")).toBe("1");
    expect(mock.captured[0]?.pathname).toContain("/service/svc/tagResources");
  });

  test("rejects unknown tools and invalid input", async () => {
    mock.reset();
    const context = createToolContext({ baseUrl: mock.baseUrl, subscriptionId: "sub-7" });
    await expect(callTool("apim_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(
      callTool("apim_TagResource_ListByService", { resourceGroupName: "", serviceName: "svc" }, context)
    ).rejects.toThrow();
    await expect(
      callTool("apim_TagResource_ListByService", { resourceGroupName: "rg", serviceName: "svc", extra: 1 }, context)
    ).rejects.toThrow();
  });
});
