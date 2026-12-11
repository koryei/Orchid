import { describe, expect, test } from "bun:test";
import { ENDPOINT_ROWS, fullPath, pathParams } from "../src/endpoints/index";

describe("endpoint table", () => {
  test("rows are unique triples with prefix-aware path parameters", () => {
    const keys = new Set(ENDPOINT_ROWS.map((row) => `${row[0]} ${row[1]}`));
    expect(keys.size).toBe(ENDPOINT_ROWS.length);
    const row = ENDPOINT_ROWS.find((candidate) => candidate[2] === "ApiRelease_Get");
    expect(row).toBeDefined();
    if (row) {
      expect(fullPath(row).startsWith("/subscriptions/{subscriptionId}")).toBe(true);
      expect(pathParams(row)).toEqual([
        "subscriptionId",
        "resourceGroupName",
        "serviceName",
        "apiId",
        "releaseId",
      ]);
    }
  });
});
