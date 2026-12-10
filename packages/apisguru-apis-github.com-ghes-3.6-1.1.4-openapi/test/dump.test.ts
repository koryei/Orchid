import { describe, expect, test } from "bun:test";
import { ENDPOINT_TABLE, SDK_ENDPOINTS, findEndpoint, operationIdFor } from "../src/endpoints";

const METHOD_LETTERS = "GPUADHO";

describe("endpoint catalogue integrity", () => {
  test("every table line has a unique absolute path and known method codes", () => {
    const seen = new Set<string>();
    for (const line of ENDPOINT_TABLE.split("\n").map((entry) => entry.trim()).filter(Boolean)) {
      const separator = line.indexOf(" ");
      expect(separator).toBeGreaterThan(0);
      const endpointPath = line.slice(0, separator);
      const codes = line.slice(separator + 1);
      expect(endpointPath.startsWith("/")).toBe(true);
      expect(seen.has(endpointPath)).toBe(false);
      seen.add(endpointPath);
      expect(codes.length).toBeGreaterThan(0);
      for (const code of codes) {
        expect(METHOD_LETTERS).toContain(code);
      }
    }
  });

  test("expansion is deterministic and lookupable by operation id", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
      const found = findEndpoint(endpoint.operationId);
      expect(found?.method).toBe(endpoint.method);
      expect(found?.path).toBe(endpoint.path);
    }
    expect(findEndpoint(operationIdFor("GET", "/zen"))?.path).toBe("/zen");
    expect(findEndpoint("missingOperation")).toBeUndefined();
  });
});
