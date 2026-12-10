import { describe, expect, test } from "bun:test";
import * as index from "../src/index.js";

describe("package entry point", () => {
  test("re-exports the client, endpoint manifest and MCP tools", () => {
    expect(index.SDK_ENDPOINTS.length).toBe(5);
    expect(index.MCP_TOOLS.length).toBe(5);
    expect(typeof index.createClient).toBe("function");
    expect(typeof index.findTool).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://dikpeqbnwi3kx.cloudfront.net");
    expect(index.OPEN_BANKING_CONTENT_TYPE).toBe("application/prs.openbanking.opendata.v2.2+json");
    expect(index.findTool("get_atms")?.path).toBe("/open-banking/v2.2/atms");
  });
});
