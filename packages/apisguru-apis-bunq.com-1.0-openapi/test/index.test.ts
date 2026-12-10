import { expect, test } from "bun:test";
import * as index from "../src/index";

test("index re-exports the client, the manifest and the MCP surface", () => {
  expect(typeof index.BunqClient).toBe("function");
  expect(typeof index.buildUrl).toBe("function");
  expect(typeof index.callMcpTool).toBe("function");
  expect(typeof index.pathParamNames).toBe("function");
  expect(Array.isArray(index.SDK_ENDPOINTS)).toBe(true);
  expect(Array.isArray(index.MCP_TOOLS)).toBe(true);
  expect(index.MCP_TOOLS_BY_NAME.size).toBe(index.MCP_TOOLS.length);
});

test("index exposes the error class for typed catch blocks", () => {
  const error = new index.BunqApiError("boom", 418, { Error: [] });
  expect(error).toBeInstanceOf(Error);
  expect(error.status).toBe(418);
  expect(error.name).toBe("BunqApiError");
});
