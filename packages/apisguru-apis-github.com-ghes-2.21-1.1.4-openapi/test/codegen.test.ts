import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SPEC_PATH, buildEndpointTable, expectedEndpointKeys, renderEndpointModule } from "./codegen";

const spec = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as unknown;
const table = buildEndpointTable(spec);

describe("endpoint code generation", () => {
  test("regenerates src/endpoints.generated.ts from the OpenAPI document", () => {
    const target = path.join(import.meta.dir, "..", "src", "endpoints.generated.ts");
    fs.writeFileSync(target, renderEndpointModule(table));
    expect(fs.existsSync(target)).toBe(true);
  });

  test("the table covers every (METHOD, path) of the document", () => {
    const keys = new Set(expectedEndpointKeys(spec));
    const tableKeys = new Set<string>();
    for (const line of table.split("\n")) {
      const [p, ...methods] = line.split(" ");
      for (const method of methods) {
        tableKeys.add(`${method} ${p}`);
      }
    }
    expect([...keys].every((key) => tableKeys.has(key))).toBe(true);
    expect(tableKeys.size).toBe(keys.size);
    expect(tableKeys.size).toBeGreaterThan(100);
  });
});
