import { expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PKG = join(import.meta.dir, "..");

test("emit endpoint table module", () => {
  const manifest = readFileSync(join(PKG, "manifest.txt"), "utf8").split("\n");
  const rows = manifest.filter((line) => /^[A-Z]+ \//.test(line));
  const body = rows.map((row) => `  ${JSON.stringify(row)},`).join("\n");
  const source = [
    "/** Compact endpoint table: one `METHOD path operationId` entry per line. */",
    "export const ENDPOINT_ROWS: readonly string[] = [",
    body,
    "];",
    "",
  ].join("\n");
  writeFileSync(join(PKG, "src", "endpoints.ts"), source);
  expect(rows.length).toBe(428);
});
