import { describe, expect, test } from "bun:test";
import { MCP_TOOLS } from "../src/index";

describe("MCP tool schemas", () => {
  test("pacer credential tools expose path parameter schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/pacerCredential/{pacerUserId}");
    expect(tool).toBeDefined();
    expect(tool?.method).toBe("GET");
    expect(tool?.inputSchema.safeParse({ pacerUserId: "URpYwer3tyh5r56gq2" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ pacerUserId: false }).success).toBe(false);
  });

  test("collection tools accept an optional query record", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/caseCountAnalyticsByCourt");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ query: { q: 'courtId:"CORTV4vCEaKrhystBz"', pageNumber: 2 } });
    expect(parsed?.success).toBe(true);
    expect(tool?.inputSchema.safeParse({ unknownField: 1 }).success).toBe(false);
  });
});
