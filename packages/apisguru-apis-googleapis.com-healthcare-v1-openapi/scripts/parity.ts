/**
 * Parity self-check: compares `SDK_ENDPOINTS` with the operations of the
 * OpenAPI document and exits non-zero on any mismatch.
 *
 * Usage: bun scripts/parity.ts [spec-path]
 */
import { SDK_ENDPOINTS } from "../src/client";

const SPEC_PATH =
  process.argv[2] ?? "specs/valid/apisguru-apis-googleapis.com-healthcare-v1-openapi.json";
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface SpecDocument {
  paths?: Record<string, Record<string, unknown>>;
}

const spec = (await Bun.file(SPEC_PATH).json()) as SpecDocument;
const specKeys = new Set<string>();
for (const [path, operations] of Object.entries(spec.paths ?? {})) {
  for (const method of METHODS) {
    const operation = operations[method];
    if (operation !== undefined && typeof operation === "object") {
      specKeys.add(`${method.toUpperCase()} ${path}`);
    }
  }
}

const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
const missing = [...specKeys].filter((key) => !sdkKeys.has(key));
const extra = [...sdkKeys].filter((key) => !specKeys.has(key));

console.log(
  JSON.stringify({ specEndpoints: specKeys.size, sdkEndpoints: sdkKeys.size, missing, extra })
);

if (missing.length > 0 || extra.length > 0) {
  process.exit(1);
}
