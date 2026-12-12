import { describe, expect, test } from "bun:test";
import { SDK_OPERATIONS, findOperation } from "../src/client";

describe("operation table", () => {
  test("every operation has a unique operationId and a versioned path", () => {
    const ids = new Set(SDK_OPERATIONS.map((op) => op.operationId));
    expect(ids.size).toBe(SDK_OPERATIONS.length);
    for (const op of SDK_OPERATIONS) {
      expect(op.path.startsWith("/2020-05-31/")).toBe(true);
      expect(findOperation(op.operationId)).toBe(op);
    }
  });
});
