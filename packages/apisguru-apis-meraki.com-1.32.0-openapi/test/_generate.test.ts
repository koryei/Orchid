import { expect, test } from "bun:test";
import { ENDPOINTS } from "../src/endpoints/index";
import { PART_1 } from "../src/endpoints/part-1";
import { PART_2 } from "../src/endpoints/part-2";
import { PART_3 } from "../src/endpoints/part-3";
import { PART_4 } from "../src/endpoints/part-4";
import { PART_5 } from "../src/endpoints/part-5";
import { pathParamNames } from "../src/endpoints/types";

test("every endpoint table part contributes rows", () => {
  for (const part of [PART_1, PART_2, PART_3, PART_4, PART_5]) {
    expect(part.length).toBeGreaterThan(0);
  }
  expect(PART_1.length + PART_2.length + PART_3.length + PART_4.length + PART_5.length).toBe(
    ENDPOINTS.length,
  );
});

test("rows carry a verb, an absolute path and an operation id", () => {
  for (const endpoint of ENDPOINTS) {
    expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]).toContain(endpoint.method);
    expect(endpoint.path.startsWith("/")).toBe(true);
    expect(endpoint.operationId.length).toBeGreaterThan(0);
  }
});

test("path placeholders are balanced and unique per row", () => {
  for (const endpoint of ENDPOINTS) {
    const names = pathParamNames(endpoint.path);
    expect(new Set(names).size).toBe(names.length);
    const opens = endpoint.path.split("{").length - 1;
    const closes = endpoint.path.split("}").length - 1;
    expect(opens).toBe(closes);
    expect(opens).toBe(names.length);
  }
});
