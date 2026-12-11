import { expect, test } from "bun:test";
import { ENDPOINTS, operationIdFor, pathParamsFor } from "../src/endpoints";

test("endpoint table is well-formed and operation ids are unique", () => {
  expect(ENDPOINTS.length).toBeGreaterThan(200);
  const ids = new Set<string>();
  for (const endpoint of ENDPOINTS) {
    expect(endpoint.method).toBe(endpoint.method.toUpperCase());
    expect(endpoint.path.startsWith("/")).toBe(true);
    expect(ids.has(endpoint.operationId)).toBe(false);
    ids.add(endpoint.operationId);
  }
});

test("path parameters are extracted from templated paths", () => {
  expect(pathParamsFor("/instances/{id}/frames/{frame}/raw")).toEqual(["id", "frame"]);
  expect(pathParamsFor("/system")).toEqual([]);
  expect(operationIdFor("GET", "/instances/{id}/frames/{frame}/raw")).toBe("getInstancesIdFramesFrameRaw");
});
