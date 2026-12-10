import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const GOLDEN = path.resolve(import.meta.dir, "endpoints.generated.txt");

function goldenKeys(): string[] {
  const raw = fs.readFileSync(GOLDEN, "utf8");
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [method, endpointPath] = line.split(" ");
      return `${method ?? ""} ${endpointPath ?? ""}`;
    });
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS matches the recorded OpenAPI operation manifest", () => {
    const expected = goldenKeys();
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(expected).toHaveLength(305);
    expect(new Set(expected).size).toBe(305);
    expect(actual).toEqual(expected);
  });

  test("MCP_TOOLS matches the recorded OpenAPI operation manifest", () => {
    const expected = goldenKeys();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(actual).toEqual(expected);
  });
});
