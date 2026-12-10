import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/index";

const SPEC_PATH = path.join(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-github.com-github.ae-1.1.4-openapi.json",
);

test("endpoint table round-trips to unique operation ids matching the spec", () => {
  const doc = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string } | undefined>>;
  };
  const specIds = new Set<string>();
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const [m, op] of Object.entries(ops)) {
      if (!op || typeof op !== "object") continue;
      specIds.add(op.operationId ?? `${m}_${p}`);
    }
  }
  const ids = SDK_ENDPOINTS.map((e) => e.operationId);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.length).toBe(specIds.size);
  for (const id of specIds) expect(ids.includes(id)).toBe(true);
});
