import { describe, expect, test } from "bun:test";
import { OPERATIONS } from "../src/operations";
import { PARAMS, SUMMARIES } from "../src/params";

describe("generated tables", () => {
  test("every operation has parameters and a summary entry", () => {
    expect(OPERATIONS.length).toBeGreaterThan(0);
    for (const operation of OPERATIONS) {
      expect(Array.isArray(PARAMS[operation])).toBe(true);
      expect(SUMMARIES[operation].length).toBeGreaterThan(0);
    }
  });

  test("operation names are unique", () => {
    expect(new Set(OPERATIONS).size).toBe(OPERATIONS.length);
  });
});
