import { describe, expect, test } from "bun:test";
import { OPERATION_IDS, SDK_ENDPOINTS, TARGET_PREFIX, targetPath } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("operation surface", () => {
  test("every operation id is a unique PascalCase identifier", () => {
    expect(OPERATION_IDS.length).toBeGreaterThan(100);
    expect(new Set(OPERATION_IDS).size).toBe(OPERATION_IDS.length);
    for (const id of OPERATION_IDS) {
      expect(id).toMatch(/^[A-Z][A-Za-z0-9]+$/);
    }
  });

  test("every endpoint path is the X-Amz-Target form of its operation id", () => {
    expect(TARGET_PREFIX).toBe("AmazonSSM");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(targetPath(endpoint.operationId));
      expect(endpoint.path.startsWith(`/#X-Amz-Target=${TARGET_PREFIX}.`)).toBe(true);
    }
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    expect(MCP_TOOLS).toHaveLength(OPERATION_IDS.length);
  });
});
