import { describe, expect, test } from "bun:test";
import { ENDPOINTS, SITE, SLOT } from "../src/endpoints.generated";

describe("generated endpoint inventory", () => {
  test("shared prefixes describe the app and slot resource paths", () => {
    expect(SITE).toContain("/providers/Microsoft.Web/sites/{name}");
    expect(SLOT).toBe(`${SITE}/slots/{slot}`);
  });

  test("every row is a well-formed operation tuple", () => {
    expect(ENDPOINTS.length).toBe(349);
    for (const [method, endpointPath, operationId, query, hasBody] of ENDPOINTS) {
      expect(method).toMatch(/^[A-Z]+$/);
      expect(endpointPath.startsWith("/subscriptions/")).toBe(true);
      expect(operationId.startsWith("WebApps_")).toBe(true);
      expect(typeof query).toBe("string");
      expect(typeof hasBody).toBe("boolean");
    }
  });

  test("operation ids are unique", () => {
    const ids = new Set(ENDPOINTS.map((row) => row[2]));
    expect(ids.size).toBe(ENDPOINTS.length);
  });
});
