import { expect, test } from "bun:test";
import { ENDPOINT_ROWS } from "../src/endpoints";

// Keeps the generated table honest: fails loudly if a duplicate operation id
// ever slips in, which would make two MCP tools collide on one name.
test("operation ids are unique across the table", () => {
  const ids = ENDPOINT_ROWS.map((row) => row[2]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  expect(duplicates).toEqual([]);
});

test("table spans multiple HTTP methods", () => {
  const methods = new Set(ENDPOINT_ROWS.map((row) => row[0]));
  expect([...methods].sort()).toEqual(["DELETE", "GET", "HEAD", "POST"]);
});

test("every templated path has at least one placeholder", () => {
  const templated = ENDPOINT_ROWS.filter((row) => row[1].includes("{"));
  expect(templated.length).toBeGreaterThan(100);
  for (const [, path] of templated) {
    expect(path.match(/\{[^}]+\}/g)?.length ?? 0).toBeGreaterThan(0);
  }
});
