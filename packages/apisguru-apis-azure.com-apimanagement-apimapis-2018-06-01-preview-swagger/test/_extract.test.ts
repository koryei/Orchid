/**
 * Operation index parity.
 *
 * `endpoints.txt` is the extracted (METHOD, path, operationId) index of the
 * OpenAPI document backing this package. This suite proves that both the SDK
 * manifest and the MCP tool table stay in sync with that index.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { MCP_TOOLS, SDK_ENDPOINTS } from "../src/index";

const BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

interface IndexEntry {
  method: string;
  path: string;
  operationId: string;
}

const loadIndex = (): IndexEntry[] => {
  const file = path.join(import.meta.dir, "endpoints.txt");
  const lines = readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  return lines.map((line) => {
    const [method = "", suffix = "", operationId = ""] = line.split(" :: ");
    return { method, path: `${BASE}${suffix}`, operationId };
  });
};

const pairKey = (entry: { method: string; path: string }): string =>
  `${entry.method.toUpperCase()} ${entry.path}`;

describe("operation index parity", () => {
  const index = loadIndex();

  it("indexes the full OpenAPI surface", () => {
    expect(index.length).toBe(73);
    expect(new Set(index.map(pairKey)).size).toBe(index.length);
    expect(index.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  it("matches the SDK endpoint manifest exactly", () => {
    const indexPairs = new Set(index.map(pairKey));
    const sdkPairs = new Set(SDK_ENDPOINTS.map(pairKey));
    expect(sdkPairs.size).toBe(SDK_ENDPOINTS.length);
    expect([...sdkPairs].sort()).toEqual([...indexPairs].sort());
    const sdkIds = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    for (const entry of index) expect(sdkIds.has(entry.operationId as never)).toBe(true);
  });

  it("matches the MCP tool table exactly", () => {
    const indexPairs = new Set(index.map(pairKey));
    const toolPairs = new Set(MCP_TOOLS.map(pairKey));
    expect(toolPairs.size).toBe(MCP_TOOLS.length);
    expect([...toolPairs].sort()).toEqual([...indexPairs].sort());
    const toolIds = new Set(MCP_TOOLS.map((tool) => tool.operationId));
    for (const entry of index) expect(toolIds.has(entry.operationId)).toBe(true);
  });
});
