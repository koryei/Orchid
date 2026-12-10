import { test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client.js";
import { MCP_TOOLS } from "../src/mcp.js";

test("sdk and mcp manifests agree on every endpoint", () => {
  const sdk = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
  const mcp = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
  if (sdk.size !== mcp.size) throw new Error("manifest sizes differ");
  for (const key of sdk) {
    if (!mcp.has(key)) throw new Error(`missing in mcp: ${key}`);
  }
});
