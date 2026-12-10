import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, SDK_TAGS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("generated endpoint table", () => {
  test("is populated from the OpenAPI document", () => {
    expect(SDK_ENDPOINTS.length).toBe(336);
    expect(SDK_TAGS.length).toBe(35);
    expect(MCP_TOOLS.length).toBe(336);
  });
});
