import { expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";

test("operation catalogue is non-empty", () => {
  expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
});
