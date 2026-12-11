import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

interface Operation {
  operationId?: string;
}

interface SpecDoc {
  paths?: Record<string, Record<string, Operation | undefined>>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

test("bootstrap: generate compact endpoint table", () => {
  const specPath = path.join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-autotask.net-v1-swagger.json"
  );
  const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as SpecDoc;
  const paths = Object.keys(doc.paths ?? {}).sort();
  const lines: string[] = [];
  let total = 0;
  for (const p of paths) {
    const ops = doc.paths?.[p];
    if (!ops) continue;
    const methods = METHODS.filter((m) => ops[m]);
    if (methods.length === 0) continue;
    total += methods.length;
    lines.push(`${p}\t${methods.join(",")}`);
  }
  const table = lines.join("\n");
  const gzipBytes = zlib.gzipSync(Buffer.from(table, "utf8"), { level: 9 }).length;
  const out = path.join(import.meta.dir, "..", "src", "endpoint-data.ts");
  fs.writeFileSync(
    out,
    [
      "/** Compact operation table generated from the OpenAPI document. */",
      `export const PATH_COUNT = ${lines.length};`,
      `export const OPERATION_COUNT = ${total};`,
      `export const TABLE_RAW_BYTES = ${Buffer.byteLength(table, "utf8")};`,
      `export const TABLE_GZIP_BYTES = ${gzipBytes};`,
      `export const ENDPOINT_TABLE = ${JSON.stringify(table)};`,
      "",
    ].join("\n"),
    "utf8"
  );
  expect(total).toBeGreaterThan(0);
});
