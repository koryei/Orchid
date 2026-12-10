import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const golden = readFileSync(join(import.meta.dir, "..", "endpoints.txt"), "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line.length > 0);

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS matches the recorded OpenAPI operation manifest", () => {
    expect(golden.length).toBe(222);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path} ${e.operationId}`)).toEqual(golden);
  });

  test("every MCP tool name is unique and snake_case of its operationId", () => {
    const names = new Set<string>();
    for (const tool of MCP_TOOLS) {
      expect(names.has(tool.name)).toBe(false);
      names.add(tool.name);
      expect(tool.name).toMatch(/^[a-z][a-z0-9_]*$/);
      expect(tool.name.replace(/_/g, "")).toBe(tool.operationId.toLowerCase());
    }
  });

  test("every path template placeholder is usable by the SDK", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const placeholders = [...endpoint.path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1] ?? "");
      for (const key of placeholders) {
        expect(key).toMatch(/^[a-zA-Z0-9_]+$/);
      }
    }
  });
});
