/**
 * Verifies the generated artifacts (`src/manifest.ts`, `src/tool-data.ts`)
 * stay consistent with the endpoint records the SDK and MCP server expose.
 */
import { expect, test } from "bun:test";
import { SDK_ENDPOINTS, TOOL_RECORDS } from "../src/index";
import { ENDPOINT_MANIFEST } from "../src/manifest";
import { TOOL_DATA } from "../src/tool-data";

test("manifest, tool data and parsed endpoints stay consistent", () => {
  const manifestLines = ENDPOINT_MANIFEST.split("\n");
  const toolLines = TOOL_DATA.split("\n");
  expect(manifestLines.length).toBe(toolLines.length);
  expect(manifestLines.length).toBe(SDK_ENDPOINTS.length);
  expect(toolLines.length).toBe(TOOL_RECORDS.length);

  for (let i = 0; i < manifestLines.length; i += 1) {
    const [target, operationId] = manifestLines[i]?.split("|") as [string, string];
    const [method, path] = target.split(" ") as [string, string];
    expect(SDK_ENDPOINTS[i]).toEqual({ method, path, operationId });
    const record = TOOL_RECORDS[i];
    expect(record?.method).toBe(method);
    expect(record?.path).toBe(path);
    expect(record?.operationId).toBe(operationId);
    for (const name of record?.pathParams ?? []) {
      expect(path.includes(`{${name}}`)).toBe(true);
    }
  }
});
