/**
 * Offline parity self-check (no network, no API key required).
 *
 * Asserts that the SDK endpoint manifest and the MCP tool catalogue describe
 * exactly the same set of operations, and prints the shared manifest.
 */
import { SDK_ENDPOINTS } from "./src/client";
import { MCP_TOOLS } from "./src/mcp";

const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);

const missingInMcp = sdkKeys.filter((key) => !mcpKeys.includes(key));
const missingInSdk = mcpKeys.filter((key) => !sdkKeys.includes(key));

for (const key of sdkKeys) {
  const operationId = SDK_ENDPOINTS.find((endpoint) => `${endpoint.method} ${endpoint.path}` === key)
    ?.operationId;
  console.log(`${key.padEnd(24)} ${(operationId ?? "").padEnd(16)} mcp+tool`);
}

console.log(`sdk endpoints: ${sdkKeys.length}, mcp tools: ${mcpKeys.length}`);

if (missingInMcp.length > 0 || missingInSdk.length > 0) {
  throw new Error(
    `parity mismatch: missingInMcp=[${missingInMcp.join(", ")}] missingInSdk=[${missingInSdk.join(", ")}]`
  );
}
