import { expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/endpoints";
import { OPERATIONS } from "../src/operations";

test("generated endpoint manifest and operation metadata stay in sync", () => {
  expect(OPERATIONS).toHaveLength(SDK_ENDPOINTS.length);
  const ids = new Set<string>();
  OPERATIONS.forEach((operation, index) => {
    const endpoint = SDK_ENDPOINTS[index];
    expect(endpoint?.method).toBe(operation.method);
    expect(endpoint?.path).toBe(operation.path);
    expect(endpoint?.operationId).toBe(operation.operationId);
    ids.add(operation.operationId);
    for (const param of operation.params) {
      if (param.location === "path") {
        expect(operation.path).toContain(`{${param.name}}`);
        expect(param.required).toBe(true);
      }
    }
  });
  expect(ids.size).toBe(OPERATIONS.length);
  expect(OPERATIONS.every((operation) => operation.summary.length > 0)).toBe(true);
});
