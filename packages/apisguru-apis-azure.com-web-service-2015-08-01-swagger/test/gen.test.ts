import { describe, expect, test } from "bun:test";
import { ENDPOINT_TABLE, SDK_ENDPOINTS, fillPath, toolName } from "../src/index";

const METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

describe("generated endpoint table", () => {
  test("every row is well formed", () => {
    for (const [method, path, operationId] of ENDPOINT_TABLE) {
      expect(METHODS.has(method)).toBe(true);
      expect(path.startsWith("/")).toBe(true);
      expect(operationId.length).toBeGreaterThan(0);
    }
  });

  test("no duplicate METHOD + path pairs", () => {
    const keys = ENDPOINT_TABLE.map((row) => `${row[0]} ${row[1]}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("the table is spread over multiple parts", () => {
    expect(ENDPOINT_TABLE.length).toBe(295);
    expect(ENDPOINT_TABLE.length).toBeGreaterThan(200);
  });

  test("SDK_ENDPOINTS keeps document order and operation ids", () => {
    expect(SDK_ENDPOINTS[0]).toEqual(ENDPOINT_TABLE[0] && {
      method: ENDPOINT_TABLE[0][0],
      path: ENDPOINT_TABLE[0][1],
      operationId: ENDPOINT_TABLE[0][2],
    });
    expect(SDK_ENDPOINTS[SDK_ENDPOINTS.length - 1]?.path).toBe(ENDPOINT_TABLE[ENDPOINT_TABLE.length - 1]?.[1]);
  });

  test("fillPath encodes every placeholder", () => {
    expect(fillPath("/a/{x}/b/{y}", { x: "1", y: "a b" })).toBe("/a/1/b/a%20b");
    expect(fillPath("/a/{x}", {})).toBe("/a/");
  });

  test("toolName camel-cases operation ids", () => {
    expect(toolName(["POST", "/x", "Sites_CreateOrUpdateSite"])).toBe("sitesCreateOrUpdateSite");
    expect(toolName(["GET", "/y", "Global_GetAllSites"])).toBe("globalGetAllSites");
  });
});
