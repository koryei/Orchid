import { describe, expect, test } from "bun:test";
import { ENDPOINTS } from "../src/endpoints.js";
import { pathParamNames } from "../src/mcp.js";

describe("endpoint table", () => {
  test("parses path placeholders", () => {
    expect(pathParamNames(ENDPOINTS[0]?.[1] ?? "")).toEqual([]);
  });
});
