import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

const SLUG = "apisguru-apis-github.com-ghes-3.8-1.1.4-openapi";
const DOC_PATH = path.join(import.meta.dir, "..", "..", "..", "specs", "valid", `${SLUG}.json`);

interface OperationSpec {
  operationId?: string;
}

interface PathItemSpec {
  get?: OperationSpec;
  post?: OperationSpec;
  put?: OperationSpec;
  patch?: OperationSpec;
  delete?: OperationSpec;
  head?: OperationSpec;
  options?: OperationSpec;
}

interface DocumentSpec {
  paths?: Record<string, PathItemSpec>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

test("generated manifests stay in sync with the OpenAPI document", async () => {
  const doc = JSON.parse(fs.readFileSync(DOC_PATH, "utf8")) as DocumentSpec;
  const specKeys: string[] = [];
  for (const [endpointPath, item] of Object.entries(doc.paths ?? {})) {
    for (const method of METHODS) {
      const op = item[method];
      if (!op) continue;
      specKeys.push(`${method.toUpperCase()} ${endpointPath}|${op.operationId ?? `${method}_${endpointPath}`}`);
    }
  }
  const { ENDPOINT_MANIFEST } = (await import("../src/manifest")) as { ENDPOINT_MANIFEST: string };
  const manifestKeys = ENDPOINT_MANIFEST.split("\n");
  expect(manifestKeys.length).toBe(specKeys.length);
  expect(new Set(manifestKeys)).toEqual(new Set(specKeys));
});
