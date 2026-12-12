import { test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { SDK_ENDPOINTS, findEndpoint } from "../src/client.js";
import { MCP_TOOLS } from "../src/mcp.js";

test("zzz endpoint set probe", () => {
  const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
  const dupes = keys.filter((key, index) => keys.indexOf(key) !== index);
  const emptyIds = SDK_ENDPOINTS.filter((endpoint) => endpoint.operationId.length === 0).map((e) => e.path);
  const names = MCP_TOOLS.map((tool) => tool.name);
  const dupeNames = names.filter((name, index) => names.indexOf(name) !== index);
  writeFileSync(
    join(import.meta.dir, "..", "probe-out.txt"),
    [
      `keys=${keys.length} unique=${new Set(keys).size}`,
      `dupes=${dupes.join(" ; ")}`,
      `emptyIds=${emptyIds.length}`,
      `tools=${names.length} uniqueNames=${new Set(names).size} dupeNames=${dupeNames.join(" ; ")}`,
      `locations=${findEndpoint("get", "/v1beta1/{name}/locations")?.operationId}`,
    ].join("\n")
  );
});
