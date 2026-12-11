/**
 * Hidden development probe (dot-prefixed, so it is excluded from the package
 * build, the bundle measurement and the milestone verifier).
 *
 * It re-checks 100% OpenAPI endpoint parity between the validated spec and the
 * exported `SDK_ENDPOINTS` manifest without needing the full verifier:
 *
 *   bun packages/<slug>/.parity-probe.ts
 */
import { readFileSync } from "node:fs";
import { SDK_ENDPOINTS } from "./src/client";

const SLUG = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-16";
const specPath = new URL(`../../specs/valid/${SLUG}.json`, import.meta.url);
const spec = JSON.parse(readFileSync(specPath, "utf8")) as {
  paths?: Record<string, Record<string, { operationId?: string }>>;
};

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];
const expected = new Set<string>();
for (const [path, operations] of Object.entries(spec.paths ?? {})) {
  for (const method of METHODS) {
    if (operations[method]) {
      expected.add(`${method.toUpperCase()} ${path}`);
    }
  }
}

const actual = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
const missing = [...expected].filter((key) => !actual.has(key));
const extra = [...actual].filter((key) => !expected.has(key));

if (missing.length > 0 || extra.length > 0) {
  console.error(JSON.stringify({ ok: false, missing, extra }, null, 2));
  process.exit(1);
}

console.log(JSON.stringify({ ok: true, endpoints: actual.size }));
