import { describe, expect, test } from "bun:test";
import { ROUTES } from "../src/routes";

describe("route table", () => {
  test("is a non-empty list of METHOD[,METHOD] path entries", () => {
    expect(ROUTES.length).toBeGreaterThan(0);
    for (const route of ROUTES) {
      expect(route).toMatch(/^[A-Z]+(,[A-Z]+)* \//);
    }
  });

  test("contains no duplicate route templates", () => {
    const paths = ROUTES.map((route) => route.slice(route.indexOf(" ") + 1));
    expect(new Set(paths).size).toBe(paths.length);
  });
});
