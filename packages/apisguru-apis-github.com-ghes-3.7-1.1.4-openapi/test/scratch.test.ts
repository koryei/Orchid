import { describe, expect, test } from "bun:test";
import { ENDPOINT_TABLE, parseEndpoints } from "../src/endpoints";

describe("endpoint table", () => {
  test("every line is a METHOD followed by a single path", () => {
    const lines = ENDPOINT_TABLE.split("\n").filter((line) => line.trim().length > 0);
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(line).toMatch(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \/\S*$/);
    }
  });

  test("parseEndpoints derives unique operation ids", () => {
    const endpoints = parseEndpoints();
    expect(endpoints.length).toBe(
      ENDPOINT_TABLE.split("\n").filter((line) => line.trim().length > 0).length
    );
    const ids = new Set(endpoints.map((e) => e.operationId));
    expect(ids.size).toBe(endpoints.length);
  });

  test("parses a small custom table", () => {
    const parsed = parseEndpoints("GET /a/{b}\nDELETE /c");
    expect(parsed).toEqual([
      { method: "GET", path: "/a/{b}", operationId: "get_a_by_b" },
      { method: "DELETE", path: "/c", operationId: "delete_c" },
    ]);
  });
});
