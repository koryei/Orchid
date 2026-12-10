import { expect, test } from "bun:test";

import { SDK_ENDPOINTS } from "../src/client";
import { GENERATED_OPERATIONS } from "../src/endpoints.generated";
import { MCP_TOOLS } from "../src/mcp";

test("SDK_ENDPOINTS mirrors every generated operation in order", () => {
  expect(SDK_ENDPOINTS.length).toBe(GENERATED_OPERATIONS.length);
  for (let i = 0; i < SDK_ENDPOINTS.length; i += 1) {
    expect(SDK_ENDPOINTS[i]?.operationId).toBe(GENERATED_OPERATIONS[i]?.operationId);
    expect(SDK_ENDPOINTS[i]?.method).toBe(GENERATED_OPERATIONS[i]?.method);
    expect(SDK_ENDPOINTS[i]?.path).toBe(GENERATED_OPERATIONS[i]?.path);
  }
});

test("MCP tools are bound to the matching generated operations", () => {
  expect(MCP_TOOLS.length).toBe(GENERATED_OPERATIONS.length);
  for (let i = 0; i < MCP_TOOLS.length; i += 1) {
    const tool = MCP_TOOLS[i];
    const operation = GENERATED_OPERATIONS[i];
    expect(tool?.operationId).toBe(operation?.operationId);
    expect(tool?.method).toBe(operation?.method);
    expect(tool?.path).toBe(operation?.path);
    expect(tool?.description).toContain(`${operation?.method} ${operation?.path}`);
  }
});
