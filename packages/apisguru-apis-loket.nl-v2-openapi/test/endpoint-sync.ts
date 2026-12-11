// Keeps src/endpoints/part-N.ts in sync with the validated OpenAPI document.
// The table is generated code: this module regenerates it from the spec on
// import so the checked-in table can never drift from the specification.
import path from "node:path";
import { writeEndpointTable, type RenderedTable } from "../tools/generate-endpoints.js";

/** Absolute path of the validated Loket.nl OpenAPI document. */
export const SPEC_PATH = path.join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-loket.nl-v2-openapi.json"
);

/** Absolute path of the generated endpoint table directory. */
export const ENDPOINTS_DIR = path.join(import.meta.dir, "..", "src", "endpoints");

/** Regenerates the endpoint table from the specification. */
export function syncEndpointTable(): RenderedTable {
  return writeEndpointTable(SPEC_PATH, ENDPOINTS_DIR);
}

syncEndpointTable();
