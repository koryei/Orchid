import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import { ENDPOINT_TABLE } from "../src/endpoints.generated";
import { SDK_ENDPOINTS } from "../src/client";

describe("generated endpoint table", () => {
  test("is committed to src/endpoints.generated.ts", () => {
    const file = new URL("../src/endpoints.generated.ts", import.meta.url);
    expect(fs.existsSync(file)).toBe(true);
    expect(ENDPOINT_TABLE.length).toBeGreaterThan(1_000);
  });

  test("expands into the SDK manifest without duplicates", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /");
    expect(keys).toContain("GET /repos/{owner}/{repo}");
  });
});
