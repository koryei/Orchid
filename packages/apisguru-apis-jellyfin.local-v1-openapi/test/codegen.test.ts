import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { ENDPOINT_ROWS } from "../src/endpoints";
import { PART_1 } from "../src/endpoints/part-1";
import { PART_2 } from "../src/endpoints/part-2";
import { PART_3 } from "../src/endpoints/part-3";
import { PART_4 } from "../src/endpoints/part-4";
import { pathParamNames } from "../src/endpoints/rows";

const SPEC = `${import.meta.dir}/../../../specs/valid/apisguru-apis-jellyfin.local-v1-openapi.json`;
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

describe("endpoint table", () => {
  test("concatenates the four parts without gaps", () => {
    expect(PART_1.length).toBe(120);
    expect(PART_2.length).toBe(120);
    expect(PART_3.length).toBe(120);
    expect(PART_4.length).toBe(48);
    expect(ENDPOINT_ROWS.length).toBe(PART_1.length + PART_2.length + PART_3.length + PART_4.length);
  });

  test("keeps every row a method, an absolute path and an operation id", () => {
    for (const [method, path, operationId] of ENDPOINT_ROWS) {
      expect(method).toBe(method.toUpperCase());
      expect(path.startsWith("/")).toBe(true);
      expect(operationId.length).toBeGreaterThan(0);
    }
  });

  test("orders rows by path and keeps (METHOD, path) unique", () => {
    const paths = ENDPOINT_ROWS.map((row) => row[1]);
    expect([...paths].sort((a, b) => a.localeCompare(b))).toEqual(paths);
    const keys = new Set(ENDPOINT_ROWS.map((row) => `${row[0]} ${row[1]}`));
    expect(keys.size).toBe(ENDPOINT_ROWS.length);
  });

  test("extracts path parameter names in declaration order", () => {
    expect(pathParamNames("/Items/{itemId}/Images/{imageType}/{imageIndex}")).toEqual([
      "itemId",
      "imageType",
      "imageIndex",
    ]);
    expect(pathParamNames("/System/Info/Public")).toEqual([]);
    expect(pathParamNames("/Audio/{itemId}/hls1/{playlistId}/{segmentId}.{container}")).toEqual([
      "itemId",
      "playlistId",
      "segmentId",
      "container",
    ]);
  });

  test("covers every operation of the OpenAPI document", async () => {
    if (!existsSync(SPEC)) {
      expect(ENDPOINT_ROWS.length).toBeGreaterThan(0);
      return;
    }
    const doc = (await Bun.file(SPEC).json()) as { paths: Record<string, Record<string, unknown>> };
    const expected: string[] = [];
    for (const [p, ops] of Object.entries(doc.paths)) {
      for (const m of METHODS) {
        if (ops[m] && typeof ops[m] === "object") {
          expected.push(`${m.toUpperCase()} ${p}`);
        }
      }
    }
    const actual = new Set(ENDPOINT_ROWS.map((row) => `${row[0]} ${row[1]}`));
    expect(expected.filter((key) => !actual.has(key))).toEqual([]);
    expect(actual.size).toBe(expected.length);
  });
});
