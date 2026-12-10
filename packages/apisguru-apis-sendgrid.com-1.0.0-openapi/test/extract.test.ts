import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";

const SNAPSHOT = path.join(import.meta.dir, "_endpoints.json");

type Row = [method: string, route: string, operationId: string];

describe("OpenAPI manifest snapshot", () => {
  test("snapshot rows match the exported SDK endpoint manifest", () => {
    const rows: Row[] = JSON.parse(fs.readFileSync(SNAPSHOT, "utf8"));
    expect(rows.length).toBe(SDK_ENDPOINTS.length);
    const snapshotKeys = rows.map(([method, route]) => `${method} ${route}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(snapshotKeys).toEqual(sdkKeys);
  });

  test("every operationId in the snapshot is preserved verbatim", () => {
    const rows: Row[] = JSON.parse(fs.readFileSync(SNAPSHOT, "utf8"));
    const byKey = new Map(SDK_ENDPOINTS.map((e) => [`${e.method} ${e.path}`, e.operationId]));
    for (const [method, route, operationId] of rows) {
      expect(byKey.get(`${method} ${route}`)).toBe(operationId);
    }
  });
});
